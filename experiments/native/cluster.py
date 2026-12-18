"""A disposable, loopback-only index. No endpoints or cluster settings are changed."""
import contextlib
import http.client
import json
import os
import uuid


class Cluster:
    def __init__(self, port=None):
        self.http = http.client.HTTPConnection('127.0.0.1', port or int(os.getenv('ES_PORT', '19258')), timeout=180)
        info = self.call('GET', '/')
        if info['cluster_name'] != 'mb-native-local' or info['version']['number'] != '9.6.0':
            raise RuntimeError('Use a disposable mb-native-local 9.6.0 node.')
        self.version = info['version']['number']
        self.license = self.call('GET', '/_license')['license']['type']

    def call(self, method, path, body=None):
        bulk = isinstance(body, str)
        payload = body if bulk else None if body is None else json.dumps(body)
        self.http.request(method, path, payload.encode() if payload else None,
                          {'Content-Type': 'application/x-ndjson' if bulk else 'application/json'})
        response = self.http.getresponse()
        data = json.loads(response.read())
        if (response.status >= 300 or data.get('errors') or data.get('timed_out')
                or data.get('_shards', {}).get('failed') or data.get('failures')):
            raise RuntimeError(str(data)[:1000])
        return data

    @contextlib.contextmanager
    def index(self, fields, records):
        idx = '/mb-lab-' + uuid.uuid4().hex
        self.call('PUT', idx, {'settings': {'number_of_shards': 1, 'number_of_replicas': 0,
                                            'refresh_interval': '-1'},
                               'mappings': {'properties': fields}})
        try:
            count, batch = 0, []
            for key, record in records:
                batch.extend([json.dumps({'index': {'_id': key}}), json.dumps(record)])
                count += 1
                if count % 300 == 0:
                    self.call('POST', idx+'/_bulk', '\n'.join(batch)+'\n')
                    batch.clear()
            if batch:
                self.call('POST', idx+'/_bulk', '\n'.join(batch)+'\n')
            self.call('POST', idx+'/_refresh')
            self.call('POST', idx+'/_forcemerge?max_num_segments=1')
            self.call('POST', idx+'/_refresh')
            if self.call('GET', idx+'/_count')['count'] != count:
                raise RuntimeError('Incomplete index')
            yield idx
        finally:
            self.call('DELETE', idx)
            self.http.close()
