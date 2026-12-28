// Stand-in for Engineering Notes' public/labs/security-diagrams.mjs. The lab
// modules copied next to this file import linkTakeaway from it. On Notes it
// links to the article's key takeaway; here it links to the same article.
// The standalone page already shows its own title and a link to the article.
// It has no enclosing Notes article heading or breadcrumb to copy.
export function addLabContext() {}

export function linkTakeaway(parent) {
  const link = window.securityTakeaway;
  if (!link || parent.querySelector('.sd-takeaway-link')) return;
  const a = document.createElement('a');
  a.className = 'sd-takeaway-link textlink';
  a.href = link.href;
  a.textContent = link.text;
  parent.append(a);
}
