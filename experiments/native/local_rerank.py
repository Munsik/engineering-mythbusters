"""Launch a temporary local MiniLM inference endpoint for Elasticsearch's reranker."""
import json
import secrets
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

from run import Cluster, predict, main
from replay import cross_encoder


def experiment(runner=main):
    node = Cluster()
    model = cross_encoder()
    secret = secrets.token_hex(24)
    name = 'mb-rerank-'+secrets.token_hex(8)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_POST(self):
            self.connection.settimeout(30)
            if self.path != '/score' or self.headers.get('Authorization') != 'Bearer '+secret:
                return self.send_error(403)
            size = int(self.headers.get('Content-Length', '0'))
            if self.headers.get('Transfer-Encoding','').lower() == 'chunked':
                raw = bytearray()
                while True:
                    chunk = int(self.rfile.readline(128).split(b';')[0], 16)
                    if not chunk:
                        self.rfile.readline(128)
                        break
                    if not 0 < chunk <= 2000000-len(raw):
                        return self.send_error(413)
                    raw.extend(self.rfile.read(chunk))
                    if self.rfile.read(2) != b'\r\n':
                        return self.send_error(400)
            elif 0 < size <= 2000000:
                raw = self.rfile.read(size)
            else:
                return self.send_error(413)
            payload = json.loads(raw)
            docs = payload['documents']
            if not 0 < len(docs) <= 50:
                return self.send_error(400)
            logits = predict(model, [(payload['query'], doc) for doc in docs])
            result = sorted([{'index': i, 'score': v} for i,v in enumerate(logits)],
                            key=lambda r: -r['score'])
            body = json.dumps({'results': result}, allow_nan=False).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    with HTTPServer(('127.0.0.1', 0), Handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        endpoint = '/_inference/rerank/'+name
        try:
            node.call('PUT',endpoint,{'service':'custom','service_settings':{
                'url': f'http://127.0.0.1:{server.server_port}/score',
                'secret_parameters':{'api_key':secret},
                'headers':{'Authorization':'Bearer ${api_key}', 'Content-Type':'application/json'},
                'request':'{"documents": ${input}, "query": ${query}}',
                'response':{'json_parser':{'reranked_index':'$.results[*].index',
                                            'relevance_score':'$.results[*].score'}}}})
            try:
                runner(name)
            finally:
                node.call('DELETE', endpoint)
        finally:
            server.shutdown()
            thread.join()
            node.http.close()


if __name__ == '__main__':
    experiment()
