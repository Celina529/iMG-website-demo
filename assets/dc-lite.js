/* iMG site – tiny template runtime.
 * Renders {{ holes }}, <sc-for>, <sc-if> and <dc-import> from <template id="tpl-NAME">
 * elements, and re-renders a component when its state changes.
 * Works in the browser and (for pre-rendering) in Node with a DOM shim. */
(function (root) {
  'use strict';

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) {
      let changed = false;
      for (const k in patch) if (this.state[k] !== patch[k]) changed = true;
      Object.assign(this.state, patch);
      if (changed && this.__rerender) this.__rerender();
    }
    renderVals() { return {}; }
  }

  const HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  const FULL = /^\s*\{\{\s*([^}]*?)\s*\}\}\s*$/;

  function lookup(scope, path) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    let v = scope;
    for (const k of path.split('.')) { if (v == null) return undefined; v = v[k]; }
    return v;
  }
  const interp = (s, scope) => s.replace(HOLE, (_, p) => { const v = lookup(scope, p); return v == null ? '' : String(v); });
  const raw = (s, scope) => { const m = FULL.exec(s); return m ? lookup(scope, m[1]) : interp(s, scope); };

  function createDC(doc, getTemplate) {
    const defs = {};

    function define(name, cls, defaults) { defs[name] = { cls, defaults: defaults || {} }; }

    function instantiate(name, props) {
      const d = defs[name];
      if (!d) throw new Error('Unknown component ' + name);
      const inst = new d.cls(Object.assign({}, d.defaults, props));
      inst.__name = name; inst.__kids = [];
      return inst;
    }

    function renderComponent(inst) {
      const vals = inst.renderVals() || {};
      const scope = Object.assign({}, inst.props, vals);
      const frag = doc.createDocumentFragment();
      const ctx = { inst, kid: 0 };
      renderChildren(getTemplate(inst.__name), scope, frag, ctx);
      inst.__kids.length = ctx.kid;
      return frag;
    }

    function renderChildren(src, scope, parent, ctx) {
      for (const n of Array.from(src.childNodes)) renderNode(n, scope, parent, ctx);
    }

    function renderNode(n, scope, parent, ctx) {
      if (n.nodeType === 3) { parent.appendChild(doc.createTextNode(interp(n.data, scope))); return; }
      if (n.nodeType !== 1) return;
      const tag = n.localName;
      if (tag === 'sc-for') {
        const list = raw(n.getAttribute('list') || '', scope) || [];
        const as = n.getAttribute('as') || 'item';
        for (const item of list) renderChildren(n, Object.assign({}, scope, { [as]: item }), parent, ctx);
        return;
      }
      if (tag === 'sc-if') { if (raw(n.getAttribute('value') || '', scope)) renderChildren(n, scope, parent, ctx); return; }
      if (tag === 'dc-import') {
        const name = n.getAttribute('name');
        const props = {};
        for (const a of Array.from(n.attributes)) {
          if (a.name === 'name' || a.name.startsWith('hint-')) continue;
          props[a.name] = raw(a.value, scope);
        }
        let kid = ctx.inst.__kids[ctx.kid];
        if (!kid || kid.__name !== name) { kid = instantiate(name, props); ctx.inst.__kids[ctx.kid] = kid; }
        else kid.props = Object.assign({}, defs[name].defaults, props);
        ctx.kid++;
        const box = doc.createElement('div');
        box.setAttribute('data-dc', name);
        box.setAttribute('style', 'display: contents');
        box.__inst = kid;
        box.appendChild(renderComponent(kid));
        kid.__box = box;
        kid.__rerender = () => morphInto(kid.__box, renderComponent(kid));
        parent.appendChild(box);
        return;
      }
      const el = n.namespaceURI && n.namespaceURI !== 'http://www.w3.org/1999/xhtml'
        ? doc.createElementNS(n.namespaceURI, tag) : doc.createElement(tag);
      for (const a of Array.from(n.attributes)) {
        if (a.name.startsWith('hint-')) continue;
        if (/^on[a-z]+$/.test(a.name) && FULL.test(a.value)) {
          const fn = raw(a.value, scope);
          if (typeof fn === 'function') (el.__h || (el.__h = {}))[a.name.slice(2)] = fn;
          continue;
        }
        el.setAttribute(a.name, interp(a.value, scope));
      }
      renderChildren(tag === 'template' ? n.content : n, scope, el, ctx);
      parent.appendChild(el);
    }

    /* ---- morph: patch live DOM to match a fresh render, keeping elements ---- */
    function bind(el) {
      if (!el.__h || typeof el.addEventListener !== 'function') return;
      el.__bound = el.__bound || {};
      for (const type in el.__h) {
        if (el.__bound[type]) continue;
        el.__bound[type] = true;
        el.addEventListener(type, (e) => { const f = el.__h && el.__h[type]; if (f) f(e); });
      }
    }
    function bindTree(node) {
      if (node.nodeType !== 1) return;
      bind(node);
      if (node.__inst) node.__inst.__box = node;
      for (const c of Array.from(node.childNodes)) bindTree(c);
    }
    function patch(old, neu) {
      if (old.nodeType !== neu.nodeType || (old.nodeType === 1 && (old.localName !== neu.localName || old.namespaceURI !== neu.namespaceURI))) {
        old.parentNode.replaceChild(neu, old); bindTree(neu); return;
      }
      if (old.nodeType === 3) { if (old.data !== neu.data) old.data = neu.data; return; }
      if (old.nodeType !== 1) return;
      const keepValue = (old.localName === 'input' || old.localName === 'textarea') && doc.activeElement === old;
      for (const a of Array.from(old.attributes)) if (!neu.hasAttribute(a.name)) old.removeAttribute(a.name);
      for (const a of Array.from(neu.attributes)) {
        if (keepValue && a.name === 'value') continue;
        if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
      }
      old.__h = neu.__h; bind(old);
      if (neu.__inst) { old.__inst = neu.__inst; neu.__inst.__box = old; }
      patchChildren(old, Array.from(neu.childNodes));
    }
    function patchChildren(parent, fresh) {
      const cur = Array.from(parent.childNodes);
      for (let i = 0; i < fresh.length; i++) {
        if (i < cur.length) patch(cur[i], fresh[i]);
        else { parent.appendChild(fresh[i]); bindTree(fresh[i]); }
      }
      for (let i = fresh.length; i < cur.length; i++) parent.removeChild(cur[i]);
    }
    function morphInto(container, frag) { patchChildren(container, Array.from(frag.childNodes)); }

    function mount(name, container, props) {
      const inst = instantiate(name, props || {});
      inst.__box = container;
      inst.__rerender = () => morphInto(inst.__box, renderComponent(inst));
      inst.__rerender();
      return inst;
    }

    return { define, mount, renderComponent, instantiate };
  }

  const api = { DCLogic, createDC };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.DCLogic = DCLogic;
    root.DC = createDC(document, (name) => document.getElementById('tpl-' + name).content);
  }
})(typeof window !== 'undefined' ? window : globalThis);
