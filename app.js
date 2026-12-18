/* =========================================================
   页面工坊 · HTML 可视化编辑器
   纯前端实现：导入 HTML → 在隔离的 iframe 中可视化编辑 → 导出
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- 小工具 ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICON = {
    alignLeft: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h10M4 18h13"/></svg>',
    alignCenter: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 12h10M5.5 18h13"/></svg>',
    alignRight: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M10 12h10M7 18h13"/></svg>',
    image: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.5"/><path d="m4.5 18.5 4.5-4.5 3.5 3.5 3-2.5 4 3.5"/></svg>',
    trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M6.5 7l.9 12a1.2 1.2 0 0 0 1.2 1.1h6.8a1.2 1.2 0 0 0 1.2-1.1L17.5 7"/></svg>',
    link: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 13.5a4.5 4.5 0 0 0 6.4 0l2-2a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M13.5 10.5a4.5 4.5 0 0 0-6.4 0l-2 2a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
    cursor: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m4 3 6.5 17 2.6-6.9L20 10.5 4 3Z"/></svg>'
  };

  /* ---------------- 注入到 iframe 内的编辑样式 ---------------- */
  const EDITOR_CSS = [
    '[data-wb-hover]{outline:1.5px dashed rgba(79,70,229,.5)!important;outline-offset:-1px!important;}',
    '[data-wb-selected]{outline:2px solid #4f46e5!important;outline-offset:-2px!important;}',
    '::selection{background:rgba(79,70,229,.18);}',
    'body{cursor:default;outline:0!important;}',
    'a{cursor:pointer;}'
  ].join('\n');

  /* ---------------- 图集修复样式（会写进文档，导出时保留） ----------------
     报告类页面常用 Bootstrap tab 做「左右切换」图集，靠 jQuery 给 pane 加 .active。
     脚本被安全清理移除后，所有 pane 都是 display:none —— 图片就整片消失了。
     这里改成横向可滚动的图集：不依赖任何脚本，纯 CSS 就能左右划。 */
  const GALLERY_CSS = [
    '.wb-gallery{display:flex!important;flex-wrap:nowrap!important;align-items:flex-start;gap:14px;',
    'overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;',
    'padding:2px 2px 12px;scrollbar-width:thin;}',
    '.wb-gallery>.tab-pane{display:block!important;opacity:1!important;visibility:visible!important;',
    'flex:0 0 100%!important;width:100%!important;max-width:100%!important;float:none!important;',
    'position:relative;padding-bottom:22px;scroll-snap-align:center;box-sizing:border-box;}',
    '.wb-gallery>.tab-pane[hidden]{display:none!important;}',
    '.wb-gallery>.tab-pane::after{content:attr(data-cap);position:absolute;left:0;right:0;bottom:0;',
    'text-align:center;font-size:12px;line-height:20px;color:#6b7280;letter-spacing:.02em;pointer-events:none;}',
    '.wb-gallery>.tab-pane:not([data-cap])::after{content:none;}',
    '.wb-gallery img.img-gallery{height:auto!important;width:auto!important;max-width:100%!important;',
    'max-height:560px;display:block;margin:0 auto;object-fit:contain;}',
    '.wb-gallery::-webkit-scrollbar{height:9px;}',
    '.wb-gallery::-webkit-scrollbar-thumb{background:rgba(100,105,120,.3);border-radius:99px;}',
    '.wb-gallery::-webkit-scrollbar-track{background:rgba(0,0,0,.04);}',
    '.gallery-row{display:grid!important;grid-template-columns:46px minmax(0,1fr) 46px;',
    'align-items:center!important;gap:0!important;height:auto!important;min-height:0!important;}',
    '.gallery-row>*{float:none!important;max-width:none!important;width:auto!important;padding:0!important;}',
    '.gallery-row>.col-6{min-width:0!important;}',
    '.gallery-row>.col-4{grid-column:1/-1;padding:8px 0 0!important;}',
    '.gallery-row .form-control{max-width:240px;height:30px;font-size:12.5px;margin:0 0 8px;}',
    '.gallery-row .list-group{display:flex!important;flex-direction:row!important;flex-wrap:wrap;',
    'align-items:center;justify-content:flex-start;',
    'height:auto!important;max-height:none!important;overflow:visible!important;gap:6px;',
    'background:none!important;border:0!important;border-radius:0!important;}',
    '.gallery-row .list-group-item{width:auto!important;height:auto!important;min-height:0!important;',
    'line-height:1.2!important;padding:5px 11px!important;margin:0!important;font-size:12px;',
    'border:1px solid #e2e5ee!important;border-radius:99px!important;background:#fff!important;',
    'color:#4b5464!important;text-decoration:none;}',
    '.gallery-row .list-group-item:hover{background:#f5f6fa!important;border-color:#cfd5e3!important;}',
    '.gallery-row .list-group-item.action-on{background:#4f46e5!important;border-color:#4f46e5!important;color:#fff!important;}',
    '.gallery-row .button_prev{left:0!important;}',
    '.gallery-row .button_next{right:0!important;}',
    '.gallery-row .button_prev,.gallery-row .button_next{top:50%!important;transform:translateY(-50%);}',
    '@media (max-width:1100px){.wb-gallery img.img-gallery{max-height:460px;}}',
    '@media (max-width:820px){.wb-gallery img.img-gallery{max-height:320px;}}'
  ].join('');

  /* 导出后仍要让箭头、样本列表可用：一小段自包含脚本（页面工坊自己写的，不含外部代码） */
  const GALLERY_SHIM = [
    '(function(){',
    'function strip(a){var r=a.closest&&a.closest(".gallery-row");return (r&&r.querySelector(".wb-gallery"))||document.querySelector(".wb-gallery");}',
    'function panes(s){return [].filter.call(s.children,function(c){return c.classList.contains("tab-pane")&&!c.hidden;});}',
    'document.addEventListener("click",function(e){',
    'var t=e.target;if(!t||!t.closest)return;',
    'var b=t.closest(".button_prev,.button_next");',
    'if(b){var s=strip(b);if(!s)return;e.preventDefault();var p=panes(s);if(!p.length)return;',
    'var w=p[0].getBoundingClientRect().width+14;s.scrollBy({left:(b.classList.contains("button_prev")?-1:1)*w,behavior:"smooth"});return;}',
    'var a=t.closest(".list-group-item");',
    'if(a&&a.getAttribute("href")&&a.getAttribute("href").charAt(0)==="#"){',
    'var pane=document.getElementById(a.getAttribute("href").slice(1));if(!pane)return;e.preventDefault();',
    'var sp=pane.parentElement,r=pane.getBoundingClientRect(),sr=sp.getBoundingClientRect();',
    'sp.scrollBy({left:r.left-sr.left-6,behavior:"smooth"});',
    '[].forEach.call(sp.children,function(c){c.classList.remove("active");});pane.classList.add("active");',
    'var g=a.parentElement;[].forEach.call(g.children,function(c){c.classList.remove("active","action-on");});',
    'a.classList.add("active","action-on");}});',
    'document.addEventListener("input",function(e){var i=e.target;',
    'if(!i.classList||!i.classList.contains("form-control"))return;',
    'var row=i.closest(".gallery-row");if(!row)return;var s=row.querySelector(".wb-gallery");if(!s)return;',
    'var q=(i.value||"").trim().toLowerCase();',
    '[].forEach.call(s.children,function(c){if(!c.classList.contains("tab-pane"))return;',
    'c.hidden=!!q&&(c.getAttribute("data-cap")||"").toLowerCase().indexOf(q)<0;});fix();});',
    'function fix(){var s=document.querySelectorAll(".wb-gallery");',
    '[].forEach.call(s,function(x){var r=x.closest(".gallery-row");if(!r)return;',
    'var p=[].filter.call(x.children,function(c){return c.classList.contains("tab-pane")&&!c.hidden;});',
    'var m=p.length>1&&x.scrollWidth>x.clientWidth+8;',
    '[].forEach.call(r.querySelectorAll(".button_prev,.button_next"),function(b){b.style.display=m?"":"none";});',
    'var c=r.querySelector(".col-4");if(c)c.style.display=p.length<=1?"none":"";});}',
    'window.addEventListener("load",fix);window.addEventListener("resize",fix);',
    '})();'
  ].join('');

  /* ---------------- 状态 ---------------- */
  const S = {
    doc: null,
    win: null,
    name: '',
    hasDoc: false,
    mode: 'edit',
    device: 'desktop',
    selected: null,
    hovered: null,
    history: [],
    hIndex: -1,
    outlineItems: [],
    timers: {},
    modalOk: null,
    bundle: null
  };

  const els = {};

  /* =========================================================
     初始化
     ========================================================= */
  function boot() {
    els.frame = $('#frame');
    els.paper = $('#paper');
    els.canvas = $('#canvas');
    els.dropzone = $('#dropzone');
    els.outline = $('#outline');
    els.inspector = $('#inspector');
    els.ftoolbar = $('#ftoolbar');
    els.fileChip = $('#fileChip');
    els.fileName = $('#fileName');
    els.docName = $('#docName');
    els.docMeta = $('#docMeta');
    els.outlineCount = $('#outlineCount');
    els.undoBtn = $('#undoBtn');
    els.redoBtn = $('#redoBtn');
    els.exportBtn = $('#exportBtn');
    els.previewBtn = $('#previewBtn');
    els.previewLabel = $('#previewLabel');
    els.deviceSeg = $('#deviceSeg');
    els.paperAddr = $('#paperAddr');
    els.paperW = $('#paperW');
    els.dragOverlay = $('#dragOverlay');
    els.toast = $('#toast');
    els.fileInput = $('#fileInput');
    els.dirInput = $('#dirInput');
    els.modalMask = $('#modalMask');
    els.modalTitle = $('#modalTitle');
    els.modalBody = $('#modalBody');
    els.modalOk = $('#modalOk');

    bindTopbar();
    bindDrop();
    bindKeys();
    bindInspector();
    bindSidebar();
    bindToolbar();
    bindModal();
    bindFrameEvents();

    renderInspector();
    buildOutline();
    updatePaperBadge();
    restoreSession();
  }

  /* =========================================================
     文件读取 / 导入
     ========================================================= */
  let dragDepth = 0;
  let dragTick = 0;

  /* 拖入遮罩：主文档和 iframe 内共用同一套状态 */
  function showDragHint() {
    dragTick = Date.now();
    if (els.dragOverlay) els.dragOverlay.classList.add('show');
  }

  function hideDragHint() {
    dragDepth = 0;
    dragTick = 0;
    if (els.dragOverlay) els.dragOverlay.classList.remove('show');
  }

  /* 拖拽被系统取消（Esc、拖出窗口等）时可能收不到 drop/leave，
     用 dragover 心跳判断拖拽是否还活着，避免遮罩卡住 */
  function watchDragIdle() {
    setInterval(() => {
      if (!els.dragOverlay || !els.dragOverlay.classList.contains('show')) return;
      if (!dragTick || Date.now() - dragTick > 1500) hideDragHint();
    }, 500);
  }

  /* 统一的落地处理：文件优先，其次网页片段，最后给出明确提示 */
  function takeDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    hideDragHint();

    const dt = e.dataTransfer;
    if (!dt) return;

    // 拖进来的是文件夹（报告类网页都是整目录），走资源包导入
    const entryList = dataTransferEntries(dt);
    if (entryList.some((en) => en.isDirectory)) {
      importFolder(entryList);
      return;
    }

    const files = dt.files;
    if (files && files.length) {
      const f = files[0];
      if (/\.zip$/i.test(f.name)) { importZip(f); return; }
      // 如果落点在 iframe 里，紧接着就要重写这个文档，延后一拍更安全
      window.setTimeout(() => readFile(f), 0);
      return;
    }

    let html = '';
    let uri = '';
    try { html = dt.getData('text/html') || ''; } catch (err) { /* 来源不允许读取内容 */ }
    try { uri = dt.getData('text/uri-list') || ''; } catch (err) { /* ignore */ }

    if (html && /<\/?[a-z][\s\S]*>/i.test(html)) {
      window.setTimeout(() => {
        loadDocument(html, '拖入的网页片段.html');
        toast('已导入拖入的网页内容');
      }, 0);
      return;
    }
    if (uri) {
      toast('拖进来的是链接，不是文件；请直接拖 .html 文件');
      return;
    }
    if (hasFiles(e)) toast('没有读到文件，请拖 .html 文件，或点左上角「选择文件」');
  }

  function bindDrop() {
    window.addEventListener('dragenter', (e) => {
      if (!hasFiles(e)) return;
      dragDepth++;
      showDragHint();
    });
    window.addEventListener('dragover', (e) => {
      // 输入框里的原生拖放（把文字拖进文本框）不拦
      if (isField(e.target)) return;
      const kind = dragKind(e);
      if (!kind) return;
      // 必须在这里放行，否则浏览器压根不会派发 drop，看起来就是"没反应"
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      if (kind === 'file') showDragHint();
    });
    window.addEventListener('dragleave', (e) => {
      if (!hasFiles(e)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0 || !e.relatedTarget) hideDragHint();
    });
    window.addEventListener('drop', (e) => {
      if (isField(e.target)) return;
      if (!dragKind(e) && !hasFiles(e)) return;
      takeDrop(e);
    });
    window.addEventListener('dragend', hideDragHint);
    watchDragIdle();

    $('#pickBtn').addEventListener('click', () => els.fileInput.click());
    $('#reimportBtn').addEventListener('click', () => els.fileInput.click());
    els.fileInput.addEventListener('change', () => {
      const f = els.fileInput.files && els.fileInput.files[0];
      if (f) readFile(f);
      els.fileInput.value = '';
    });

    // 选择整个文件夹（报告类网页都是一个目录）
    const dirBtn = $('#dirBtn');
    if (dirBtn && els.dirInput) {
      dirBtn.addEventListener('click', () => els.dirInput.click());
      els.dirInput.addEventListener('change', () => {
        const files = els.dirInput.files;
        if (files && files.length) {
          const first = String(files[0].webkitRelativePath || '').split('/')[0];
          chooseBundlePage(bundleFromFileList(files, first || '文件夹'));
        }
        els.dirInput.value = '';
      });
    }

    // 资源包里还有其他页面时，可随时切换
    const otherBtn = $('#otherPageBtn');
    if (otherBtn) {
      otherBtn.addEventListener('click', () => {
        if (S.bundle) chooseBundlePage(S.bundle);
      });
    }

    $('#sampleBtn').addEventListener('click', () => {
      S.bundle = null;
      loadDocument(SAMPLE_HTML, '示例页面.html');
      toast('已加载示例页面，试着点一下文字');
    });

    $('#pasteBtn').addEventListener('click', () => {
      openModal({
        title: '粘贴 HTML 代码',
        okText: '导入',
        body:
          '<textarea class="input" id="pasteArea" placeholder="把完整的 HTML 代码粘贴到这里…"></textarea>' +
          '<div class="ins-note" style="margin-top:10px">支持完整的 HTML 文档，或仅有 body 内容的片段。脚本会被自动移除。</div>',
        onOk(bodyEl) {
          const txt = bodyEl.querySelector('#pasteArea').value.trim();
          if (!txt) {
            toast('内容为空');
            return false;
          }
          loadDocument(txt, '粘贴的页面.html');
          toast('导入成功');
        }
      });
    });
  }

  function hasFiles(e) {
    const dt = e.dataTransfer;
    if (!dt) return false;
    if (dt.types) {
      for (let i = 0; i < dt.types.length; i++) if (dt.types[i] === 'Files') return true;
    }
    return false;
  }

  /* 这次拖动带的是文件、链接还是网页片段 */
  function dragKind(e) {
    const dt = e.dataTransfer;
    if (!dt || !dt.types) return '';
    const t = Array.prototype.slice.call(dt.types);
    if (t.indexOf('Files') > -1) return 'file';
    if (t.indexOf('text/uri-list') > -1) return 'uri';
    if (t.indexOf('text/html') > -1) return 'html';
    return '';
  }

  function isField(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
  }

  /* 画布里的页面跑在 iframe 中：直接把文件拖到画布上时，
     拖拽事件会被 iframe 的文档吃掉，父页面收不到任何通知。
     所以要在 iframe 文档里再挂一份监听，负责放行 + 上报。 */
  function bindDocDrop(doc) {
    if (!doc || doc.__wbDropBound) return;
    doc.__wbDropBound = true;

    doc.addEventListener('dragenter', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      showDragHint();
    }, true);

    doc.addEventListener('dragover', (e) => {
      const kind = dragKind(e);
      // 文件与外面的链接需要放行；页面内拖选文字保持浏览器原生行为
      if (kind !== 'file' && kind !== 'uri') return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      if (kind === 'file') showDragHint();
    }, true);

    doc.addEventListener('drop', (e) => {
      const kind = dragKind(e);
      if (kind !== 'file' && kind !== 'uri') return;
      takeDrop(e);
    }, true);
  }

  function readFile(file) {
    if (/\.zip$/i.test(file.name)) {
      importZip(file);
      return;
    }
    if (!/\.html?$/i.test(file.name) && file.type !== 'text/html') {
      toast('支持 .html 文件、.zip 压缩包或整个文件夹');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      S.bundle = null;
      loadDocument(String(reader.result || ''), file.name);
      toast('已导入，点击页面中的文字即可编辑');
    };
    reader.onerror = () => toast('文件读取失败');
    reader.readAsText(file, 'utf-8');
  }

  /* ---------------- 图集修复：把脚本驱动的 tab 图集改成可横向滑动的图集 ----------------
     原页面：.tab-content > .tab-pane(.fade)，靠 jQuery 点箭头切 active。
     脚本被移除后全部 display:none → 图片看不见。改写后所有图片并排展示，可左右划。 */
  function repairGalleries(doc) {
    const boxes = $$('.tab-content', doc).filter((box) => {
      const panes = Array.prototype.filter.call(box.children, (c) => c.classList && c.classList.contains('tab-pane'));
      if (!panes.length) return false;
      // 只有一个样本的图集也必须是可见的：它同样没有 .active，会被 Bootstrap 藏起来
      const withImg = panes.filter((p) => p.querySelector('img')).length;
      return withImg >= Math.ceil(panes.length * 0.6);
    });
    if (!boxes.length) return 0;

    let count = 0;
    boxes.forEach((box) => {
      box.classList.add('wb-gallery');
      const panes = Array.prototype.filter.call(box.children, (c) => c.classList && c.classList.contains('tab-pane'));
      panes.forEach((p) => {
        const labelId = p.getAttribute('aria-labelledby') || '';
        let lab = null;
        if (labelId) {
          lab = doc.getElementById(labelId);
          if (!lab) {
            try {
              lab = doc.querySelector('#' + labelId.replace(/[^\w-]/g, '\\$&'));
            } catch (err) {
              lab = null;
            }
          }
        }
        const cap = String((lab && lab.textContent) || p.getAttribute('aria-controls') || '').trim().slice(0, 40);
        if (cap) p.setAttribute('data-cap', cap);
        if (p.classList.contains('fade')) p.classList.remove('fade');
        count++;
      });
    });

    if (!doc.getElementById('wb-gallery-style')) {
      const st = doc.createElement('style');
      st.id = 'wb-gallery-style';
      st.textContent = GALLERY_CSS;
      (doc.head || doc.documentElement).appendChild(st);
    }
    return count;
  }

  /* ---------------- 安全清理：去掉脚本与内联事件 ---------------- */
  function sanitize(raw) {
    const doc = new DOMParser().parseFromString(String(raw || ''), 'text/html');
    $$('script, noscript, link[rel="import"]', doc).forEach((n) => n.remove());

    $$('*', doc).forEach((el) => {
      Array.prototype.slice.call(el.attributes).forEach((attr) => {
        const name = attr.name.toLowerCase();
        const val = String(attr.value || '').trim().toLowerCase();
        if (name.startsWith('on')) el.removeAttribute(attr.name);
        else if ((name === 'href' || name === 'src' || name === 'xlink:href') && val.startsWith('javascript:'))
          el.removeAttribute(attr.name);
      });
    });

    if (!doc.body) doc.body = doc.createElement('body');
    repairGalleries(doc);
    return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
  }

  /* ---------------- 载入文档 ---------------- */
  function loadDocument(raw, name) {
    const clean = sanitize(raw);
    S.name = name || '未命名.html';
    S.history = [];
    S.hIndex = -1;
    S.selected = null;
    S.hovered = null;

    els.canvas.dataset.empty = 'false';
    els.paperAddr.textContent = S.name;
    els.fileName.textContent = S.name;
    els.fileChip.classList.add('has-file');
    els.docName.textContent = S.name;

    const doc = els.frame.contentDocument || (els.frame.contentWindow && els.frame.contentWindow.document);
    if (!doc) {
      toast('当前环境不支持内嵌编辑，请用 Chrome / Edge 打开');
      return;
    }
    doc.open();
    doc.write(clean);
    doc.close();

    S.hasDoc = true;
    setupEditor();

    pushHistory();
    buildOutline();
    renderInspector();
    updateDocMeta();
    updatePaperBadge();
    updateOtherPageBtn();
    saveSession();
    setTimeout(syncGalleryArrows, 150);

    if (!cleanBody()) toast('这个文件没有可显示的内容');
  }

  function cleanBody() {
    const b = S.doc && S.doc.body;
    if (!b) return false;
    if ((b.textContent || '').trim().length) return true;
    return !!b.querySelector('img,svg,video,canvas,iframe,table,hr');
  }

  /* ---------------- 编辑器挂载 ---------------- */
  function setupEditor() {
    const doc = els.frame.contentDocument;
    if (!doc) return;
    S.doc = doc;
    S.win = els.frame.contentWindow;

    const style = doc.createElement('style');
    style.id = 'wb-editor-style';
    style.textContent = EDITOR_CSS;
    (doc.head || doc.documentElement).appendChild(style);

    if (doc.body) {
      doc.body.setAttribute('contenteditable', S.mode === 'edit' ? 'true' : 'false');
    }

    doc.addEventListener('click', onDocClick, true);
    doc.addEventListener('mouseover', onDocOver, true);
    doc.addEventListener('input', onDocInput, true);
    doc.addEventListener('keydown', onDocKey, true);
    doc.addEventListener('submit', (e) => e.preventDefault(), true);
    doc.addEventListener('scroll', onScroll, true);
    S.win.addEventListener('scroll', onScroll, true);
    S.win.addEventListener('resize', onScroll, true);

    bindDocDrop(doc);
  }

  /* =========================================================
     选中 / 悬停
     ========================================================= */
  const PICK_SEL = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,td,th,pre,img,hr,figure,table,ul,ol,button,video,iframe';

  function pick(target) {
    let n = target;
    while (n && n.nodeType !== 1) n = n.parentNode;
    if (!n || n === S.doc.body || n === S.doc.documentElement) return null;

    const hit = n.closest ? n.closest(PICK_SEL) : null;
    if (hit && hit !== S.doc.body) return hit;

    let depth = 0;
    while (n && n !== S.doc.body && depth < 3) {
      if (n.nodeType === 1 && (n.textContent || '').trim().length) return n;
      n = n.parentElement;
      depth++;
    }
    return null;
  }

  /* ---------------- 图集交互（编辑器内，父页面代为驱动） ---------------- */
  function galleryOf(anchor, doc) {
    const row = (anchor.closest && anchor.closest('.gallery-row')) || null;
    const scope = row || (doc || S.doc);
    return (row && row.querySelector('.wb-gallery')) || (scope && scope.querySelector('.wb-gallery')) || null;
  }

  function galleryPanes(strip) {
    return Array.prototype.filter.call(strip.children, (c) => c.classList.contains('tab-pane') && !c.hidden);
  }

  function galleryStep(strip) {
    const p = galleryPanes(strip)[0];
    return p ? p.getBoundingClientRect().width + 14 : strip.clientWidth * 0.8;
  }

  function galleryScroll(nav) {
    const strip = galleryOf(nav, S.doc);
    if (!strip) return;
    const dir = nav.classList.contains('button_prev') ? -1 : 1;
    strip.scrollBy({ left: dir * galleryStep(strip), behavior: 'smooth' });
    S.timers.gallery = setTimeout(() => updateFloating(), 380);
  }

  function galleryGoToLink(a) {
    const href = a.getAttribute('href') || '';
    if (href.charAt(0) !== '#') return false;
    const pane = S.doc.getElementById(href.slice(1));
    const strip = pane && pane.parentElement;
    if (!pane || !strip || !strip.classList.contains('wb-gallery')) return false;
    const r = pane.getBoundingClientRect();
    const sr = strip.getBoundingClientRect();
    strip.scrollBy({ left: r.left - sr.left - 6, behavior: 'smooth' });
    $$('.list-group-item', a.parentElement).forEach((n) => n.classList.remove('active'));
    a.classList.add('active');
    return true;
  }

  function galleryFilter(input) {
    const row = input.closest('.gallery-row');
    const strip = row && row.querySelector('.wb-gallery');
    if (!strip) return;
    const q = String(input.value || '').trim().toLowerCase();
    Array.prototype.forEach.call(strip.children, (c) => {
      if (!c.classList.contains('tab-pane')) return;
      const cap = String(c.getAttribute('data-cap') || '').toLowerCase();
      c.hidden = !!q && cap.indexOf(q) < 0;
    });
    strip.scrollLeft = 0;
    syncGalleryArrows();
  }

  /* 只有一张图的图集不需要左右箭头、也不需要样本筛选 */
  function syncGalleryArrows() {
    if (!S.doc || !S.doc.querySelectorAll) return;
    $$('.wb-gallery', S.doc).forEach((strip) => {
      const row = strip.closest && strip.closest('.gallery-row');
      if (!row) return;
      const panes = Array.prototype.filter.call(strip.children, (c) => c.classList.contains('tab-pane') && !c.hidden);
      const multi = panes.length > 1 && strip.scrollWidth > strip.clientWidth + 8;
      $$('.button_prev,.button_next', row).forEach((b) => {
        b.style.display = multi ? '' : 'none';
      });
      const side = row.querySelector('.col-4');
      if (side) side.style.display = panes.length <= 1 ? 'none' : '';
    });
  }

  function onDocClick(e) {
    const t = e.target;
    if (t && t.closest) {
      const nav = t.closest('.button_prev,.button_next');
      if (nav) {
        e.preventDefault();
        e.stopPropagation();
        galleryScroll(nav);
        return;
      }
      const listA = t.closest('.gallery-row a[data-toggle="list"], .gallery-row .list-group-item');
      if (listA && galleryGoToLink(listA)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const a = t.closest('a');
      if (a) e.preventDefault();
      if (S.mode === 'edit' && t.closest('input,textarea,select')) return;
    }
    if (S.mode !== 'edit') return;
    const el = pick(t);
    if (el) select(el);
    else deselect();
  }

  function onDocOver(e) {
    if (S.mode !== 'edit') return;
    const el = pick(e.target);
    if (el === S.hovered) return;
    clearHover();
    S.hovered = el;
    if (el && el !== S.selected) el.setAttribute('data-wb-hover', '');
  }

  function clearHover() {
    if (S.doc) {
      $$('[data-wb-hover]', S.doc).forEach((n) => n.removeAttribute('data-wb-hover'));
    }
    S.hovered = null;
  }

  function select(el) {
    if (!el || el === S.doc.body || el === S.doc.documentElement) return deselect();
    if (S.selected === el) {
      renderFloating();
      updateFloating();
      return;
    }
    if (S.selected) S.selected.removeAttribute('data-wb-selected');
    S.selected = el;
    el.removeAttribute('data-wb-hover');
    el.setAttribute('data-wb-selected', '');
    renderInspector();
    renderFloating();
    updateFloating();
    highlightOutline(el);
  }

  function deselect() {
    if (S.selected) S.selected.removeAttribute('data-wb-selected');
    S.selected = null;
    els.ftoolbar.classList.remove('show');
    renderInspector();
    highlightOutline(null);
  }

  /* =========================================================
     浮动工具条
     ========================================================= */
  function isOn(el, prop) {
    const cs = getComputedStyle(el);
    if (prop === 'bold') return parseInt(cs.fontWeight, 10) >= 600;
    if (prop === 'italic') return cs.fontStyle === 'italic' || cs.fontStyle === 'oblique';
    if (prop === 'underline') return String(cs.textDecorationLine || '').indexOf('underline') >= 0;
    if (prop === 'align') return cs.textAlign;
    return false;
  }

  function renderFloating() {
    const el = S.selected;
    if (!el) {
      els.ftoolbar.classList.remove('show');
      return;
    }

    if (el.tagName === 'IMG') {
      const ml = el.style.marginLeft || '';
      const mr = el.style.marginRight || '';
      const centered = ml === 'auto' && mr === 'auto';
      const right = ml === 'auto' && mr !== 'auto';
      els.ftoolbar.innerHTML =
        '<span class="fb-label">图片</span>' +
        '<button data-act="replace" title="替换图片">' + ICON.image + '<span>替换</span></button>' +
        '<span class="fb-sep"></span>' +
        '<button data-act="imgAlign" data-val="left" title="左对齐" class="' + (!centered && !right ? 'on' : '') + '">' + ICON.alignLeft + '</button>' +
        '<button data-act="imgAlign" data-val="center" title="居中" class="' + (centered ? 'on' : '') + '">' + ICON.alignCenter + '</button>' +
        '<button data-act="imgAlign" data-val="right" title="右对齐" class="' + (right ? 'on' : '') + '">' + ICON.alignRight + '</button>' +
        '<span class="fb-sep"></span>' +
        '<button data-act="deleteBlock" class="warn" title="删除图片">' + ICON.trash + '</button>';
      return;
    }

    const al = isOn(el, 'align');
    const alN = al === 'start' ? 'left' : al === 'end' ? 'right' : al;
    els.ftoolbar.innerHTML =
      '<button data-act="bold" title="加粗" class="' + (isOn(el, 'bold') ? 'on' : '') + '" style="font-weight:800">B</button>' +
      '<button data-act="italic" title="斜体" class="' + (isOn(el, 'italic') ? 'on' : '') + '" style="font-style:italic;font-family:Georgia,serif">I</button>' +
      '<button data-act="underline" title="下划线" class="' + (isOn(el, 'underline') ? 'on' : '') + '" style="text-decoration:underline">U</button>' +
      '<span class="fb-sep"></span>' +
      '<button data-act="align" data-val="left" title="左对齐" class="' + (alN === 'left' ? 'on' : '') + '">' + ICON.alignLeft + '</button>' +
      '<button data-act="align" data-val="center" title="居中" class="' + (alN === 'center' ? 'on' : '') + '">' + ICON.alignCenter + '</button>' +
      '<button data-act="align" data-val="right" title="右对齐" class="' + (alN === 'right' ? 'on' : '') + '">' + ICON.alignRight + '</button>' +
      '<span class="fb-sep"></span>' +
      '<button data-act="link" title="添加链接">' + ICON.link + '</button>' +
      '<button data-act="deleteBlock" class="warn" title="删除该元素">' + ICON.trash + '</button>';
  }

  function updateFloating() {
    const bar = els.ftoolbar;
    const el = S.selected;
    if (!el || !S.hasDoc || S.mode !== 'edit' || !S.doc || !S.doc.contains(el)) {
      bar.classList.remove('show');
      return;
    }
    const r = el.getBoundingClientRect();
    const ir = els.frame.getBoundingClientRect();
    const cr = els.canvas.getBoundingClientRect();
    if ((r.width === 0 && r.height === 0) || r.bottom < 4 || r.top > ir.height - 4) {
      bar.classList.remove('show');
      return;
    }
    bar.classList.add('show');
    const bw = bar.offsetWidth || 220;
    const bh = bar.offsetHeight || 34;

    let left = ir.left + r.left + r.width / 2 - bw / 2;
    let top = ir.top + r.top - bh - 8;
    if (top < cr.top + 6) top = ir.top + r.bottom + 8;
    left = Math.max(cr.left + 8, Math.min(left, cr.right - bw - 8));

    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.round(top) + 'px';
  }

  function onScroll() {
    if (S.raf) return;
    S.raf = requestAnimationFrame(() => {
      S.raf = null;
      updateFloating();
    });
  }

  function bindToolbar() {
    els.ftoolbar.addEventListener('mousedown', (e) => e.preventDefault());
    els.ftoolbar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      doAction(btn.dataset.act, btn.dataset.val);
    });
  }

  /* =========================================================
     编辑操作
     ========================================================= */
  function doAction(act, val) {
    const el = S.selected;
    if (!el && act !== 'insertImage') return;

    switch (act) {
      case 'bold':
        applyInline('bold');
        break;
      case 'italic':
        applyInline('italic');
        break;
      case 'underline':
        applyInline('underline');
        break;
      case 'align':
        el.style.textAlign = val;
        afterChange();
        break;
      case 'setColor':
        el.style.color = val;
        afterChange();
        break;
      case 'imgAlign':
        setImageAlign(el, val);
        afterChange();
        break;
      case 'link':
        askLink(el);
        break;
      case 'replace':
        openImageModal(el);
        break;
      case 'deleteBlock':
        deleteElement(el);
        break;
    }
  }

  function applyInline(kind) {
    const el = S.selected;
    const sel = S.win.getSelection();
    const range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;

    if (range && !range.collapsed) {
      S.win.focus();
      try {
        S.doc.execCommand('styleWithCSS', false, true);
        S.doc.execCommand(kind === 'underline' ? 'underline' : kind, false, null);
      } catch (err) {
        /* ignore */
      }
      afterChange();
      return;
    }
    if (!el) return;
    const cs = getComputedStyle(el);
    if (kind === 'bold') el.style.fontWeight = parseInt(cs.fontWeight, 10) >= 600 ? '400' : '700';
    if (kind === 'italic') el.style.fontStyle = cs.fontStyle === 'italic' ? 'normal' : 'italic';
    if (kind === 'underline')
      el.style.textDecoration = String(cs.textDecorationLine || '').indexOf('underline') >= 0 ? 'none' : 'underline';
    afterChange();
  }

  function setImageAlign(img, val) {
    img.style.display = 'block';
    if (val === 'center') {
      img.style.marginLeft = 'auto';
      img.style.marginRight = 'auto';
    } else if (val === 'right') {
      img.style.marginLeft = 'auto';
      img.style.marginRight = '0';
    } else {
      img.style.marginLeft = '0';
      img.style.marginRight = 'auto';
    }
  }

  function deleteElement(el) {
    if (!el || !el.parentNode) return;
    el.parentNode.removeChild(el);
    deselect();
    pushHistory();
    refreshOutlineSoon();
    updateDocMeta();
    saveSessionSoon();
    toast('已删除');
  }

  function askLink(el) {
    openModal({
      title: '添加链接',
      okText: '应用',
      body:
        '<div class="field" style="margin-bottom:10px"><div class="field-label"><span>链接地址</span></div>' +
        '<input class="input" id="linkUrl" placeholder="https://example.com" value="' + esc(el.getAttribute('data-wb-href') || '') + '"></div>' +
        '<div class="ins-note">选中文字后添加链接会更精准；未选中时会给整个元素加上链接。</div>',
      onOk(bodyEl) {
        const url = bodyEl.querySelector('#linkUrl').value.trim();
        if (!url) return false;
        const sel = S.win.getSelection();
        const range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
        if (range && !range.collapsed) {
          S.win.focus();
          try {
            S.doc.execCommand('createLink', false, url);
          } catch (err) {
            /* ignore */
          }
        } else {
          const a = S.doc.createElement('a');
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener';
          while (el.firstChild) a.appendChild(el.firstChild);
          el.appendChild(a);
        }
        afterChange();
      }
    });
  }

  function afterChange() {
    pushHistorySoon();
    renderFloating();
    renderInspector();
    updateFloating();
    updateDocMeta();
    saveSessionSoon();
  }

  /* ---------------- 块级定位与插入 ---------------- */
  const BLOCK_TAGS = { P: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, LI: 1, BLOCKQUOTE: 1, DIV: 1, SECTION: 1, ARTICLE: 1, HEADER: 1, FOOTER: 1, FIGURE: 1, TABLE: 1, UL: 1, OL: 1, PRE: 1, BODY: 1 };

  function blockOf(el) {
    let n = el;
    while (n && n !== S.doc.body && !BLOCK_TAGS[n.tagName]) n = n.parentElement;
    return n || S.doc.body;
  }

  function insertNode(node) {
    const body = S.doc.body;
    const ref = S.selected && body.contains(S.selected) ? blockOf(S.selected) : null;
    if (ref && ref !== body && ref.parentNode) ref.parentNode.insertBefore(node, ref.nextSibling);
    else body.appendChild(node);

    pushHistory();
    refreshOutlineSoon();
    updateDocMeta();
    saveSessionSoon();
    select(node);
    caretToEnd(node);
  }

  function caretToEnd(node) {
    try {
      const range = S.doc.createRange();
      const target = node.nodeType === 1 && node.firstChild && node.firstChild.nodeType === 3 ? node.firstChild : node;
      range.selectNodeContents(target);
      range.collapse(false);
      const sel = S.win.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      S.win.focus();
    } catch (e) {
      /* ignore */
    }
  }

  function doInsert(kind) {
    if (!S.hasDoc) {
      toast('请先导入一个页面');
      return;
    }
    let node = null;
    if (kind === 'heading') {
      node = S.doc.createElement('h2');
      node.textContent = '新的标题';
    } else if (kind === 'paragraph') {
      node = S.doc.createElement('p');
      node.textContent = '在这里输入正文内容，双击即可修改文字。';
    } else if (kind === 'button') {
      node = S.doc.createElement('a');
      node.href = '#';
      node.textContent = '按钮文字';
      node.setAttribute(
        'style',
        'display:inline-block;padding:12px 24px;border-radius:10px;background:#4f46e5;color:#fff;font-weight:600;text-decoration:none;font-size:14px'
      );
    } else if (kind === 'divider') {
      node = S.doc.createElement('hr');
      node.setAttribute('style', 'border:0;border-top:1px solid #e5e7eb;margin:28px 0');
    } else if (kind === 'list') {
      node = S.doc.createElement('ul');
      ['第一项内容', '第二项内容', '第三项内容'].forEach((t) => {
        const li = S.doc.createElement('li');
        li.textContent = t;
        node.appendChild(li);
      });
    } else if (kind === 'image') {
      openImageModal(null);
      return;
    }
    if (node) insertNode(node);
  }

  /* =========================================================
     图片
     ========================================================= */
  function openImageModal(target) {
    if (!S.hasDoc) {
      toast('请先导入一个页面');
      return;
    }
    let picked = '';

    openModal({
      title: target ? '替换图片' : '插入图片',
      okText: target ? '替换' : '插入',
      body:
        '<div class="tabs">' +
        '<button class="tab active" data-tab="file">上传图片</button>' +
        '<button class="tab" data-tab="url">图片链接</button>' +
        '</div>' +
        '<div class="pane" data-pane="file">' +
        '<label class="upzone" id="upzone">' +
        '<input type="file" accept="image/*" id="imgFile" hidden>' +
        ICON.image +
        '<span>点击选择图片，或把文件拖到这里</span>' +
        '</label>' +
        '<div class="thumb" id="thumbWrap" hidden style="margin-top:12px"><img id="thumb" alt=""></div>' +
        '</div>' +
        '<div class="pane" data-pane="url" hidden>' +
        '<input class="input" id="imgUrl" placeholder="https://example.com/picture.jpg">' +
        '<div class="ins-note" style="margin-top:10px">外链图片需要网络可访问；本地图片建议用上传方式。</div>' +
        '</div>',
      onMount(root) {
        const thumbWrap = root.querySelector('#thumbWrap');
        const thumb = root.querySelector('#thumb');

        const setPicked = (src) => {
          picked = src;
          thumbWrap.hidden = false;
          thumb.src = src;
        };

        root.querySelectorAll('.tab').forEach((tab) => {
          tab.addEventListener('click', () => {
            root.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
            root.querySelectorAll('.pane').forEach((p) => (p.hidden = p.dataset.pane !== tab.dataset.tab));
          });
        });

        const fileInput = root.querySelector('#imgFile');
        fileInput.addEventListener('change', () => {
          const f = fileInput.files && fileInput.files[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => setPicked(String(r.result));
          r.readAsDataURL(f);
        });

        const zone = root.querySelector('#upzone');
        ['dragenter', 'dragover'].forEach((ev) =>
          zone.addEventListener(ev, (e) => {
            e.preventDefault();
            zone.classList.add('over');
          })
        );
        ['dragleave', 'drop'].forEach((ev) =>
          zone.addEventListener(ev, (e) => {
            e.preventDefault();
            zone.classList.remove('over');
          })
        );
        zone.addEventListener('drop', (e) => {
          const f = e.dataTransfer.files && e.dataTransfer.files[0];
          if (!f || !/^image\//.test(f.type)) return;
          const r = new FileReader();
          r.onload = () => setPicked(String(r.result));
          r.readAsDataURL(f);
        });

        root.querySelector('#imgUrl').addEventListener('input', (e) => {
          if (e.target.value.trim()) setPicked(e.target.value.trim());
        });
      },
      onOk(root) {
        const url = root.querySelector('#imgUrl').value.trim();
        const finalSrc = url || picked;
        if (!finalSrc) {
          toast('请先选择一张图片');
          return false;
        }
        if (target) {
          target.removeAttribute('srcset');
          target.src = finalSrc;
          afterChange();
        } else {
          const img = S.doc.createElement('img');
          img.src = finalSrc;
          img.alt = '图片';
          img.setAttribute('style', 'max-width:100%;height:auto;border-radius:8px;display:block;margin:16px auto');
          insertNode(img);
        }
        toast(target ? '图片已替换' : '图片已插入');
      }
    });
  }

  /* =========================================================
     属性面板
     ========================================================= */
  function renderInspector() {
    if (!S.hasDoc) {
      els.inspector.innerHTML =
        '<div class="ins-head"><span class="ins-title">属性面板</span></div>' +
        '<div class="ins-empty">' +
        '<div class="ie-ico">' + ICON.cursor + '</div>' +
        '<h4>还没有打开页面</h4>' +
        '<p>把 HTML 文件拖进中间的画布，<br>或点击「加载示例页面」先看看效果。</p>' +
        '</div>';
      return;
    }

    const el = S.selected;
    if (!el) {
      els.inspector.innerHTML = idleInspector();
      return;
    }

    const tag = el.tagName.toLowerCase();
    if (tag === 'img') els.inspector.innerHTML = imageInspector(el);
    else if (tag === 'hr') els.inspector.innerHTML = simpleInspector(el, '分割线', '用于在内容之间制造视觉间隔。');
    else if (tag === 'video' || tag === 'iframe') els.inspector.innerHTML = simpleInspector(el, '嵌入内容', '可在画布中预览，删除后会从页面移除。');
    else els.inspector.innerHTML = textInspector(el);
  }

  function idleInspector() {
    return (
      '<div class="ins-head"><span class="ins-title">属性面板</span></div>' +
      '<div class="ins-empty" style="padding-bottom:8px">' +
      '<div class="ie-ico">' + ICON.cursor + '</div>' +
      '<h4>点击页面中的元素</h4>' +
      '<p>选中文字块或图片，<br>这里会显示对应的调整选项。</p>' +
      '</div>' +
      '<div class="tip-card"><b>小提示</b><br>点击文字即可直接输入修改；图片选中后可替换或删除。</div>' +
      '<div class="ins-head" style="border-top:1px solid var(--line);border-bottom:0;padding-bottom:6px"><span class="ins-title" style="font-size:11.5px;color:var(--text-3)">快捷键</span></div>' +
      '<div style="padding:0 14px 18px"><div class="kbd-list">' +
      '<div class="kbd-row"><span>撤销</span><kbd>Ctrl Z</kbd></div>' +
      '<div class="kbd-row"><span>重做</span><kbd>Ctrl Shift Z</kbd></div>' +
      '<div class="kbd-row"><span>加粗选中文字</span><kbd>Ctrl B</kbd></div>' +
      '<div class="kbd-row"><span>导出页面</span><kbd>Ctrl S</kbd></div>' +
      '</div></div>'
    );
  }

  function alignButtons(current, act) {
    const items = [
      ['left', ICON.alignLeft, '左对齐'],
      ['center', ICON.alignCenter, '居中'],
      ['right', ICON.alignRight, '右对齐']
    ];
    return (
      '<div class="seg-full">' +
      items
        .map(
          (i) =>
            '<button data-act="' + act + '" data-val="' + i[0] + '" title="' + i[2] + '" class="' +
            (current === i[0] ? 'active' : '') + '">' + i[1] + '</button>'
        )
        .join('') +
      '</div>'
    );
  }

  function textInspector(el) {
    const tag = el.tagName.toLowerCase();
    const cs = getComputedStyle(el);
    const fs = Math.round(parseFloat(cs.fontSize) || 16);
    const color = rgbToHex(cs.color);
    const align = cs.textAlign === 'start' ? 'left' : cs.textAlign === 'end' ? 'right' : cs.textAlign;
    const isHead = /^h[1-6]$/.test(tag);
    const presets = ['#14171c', '#5c6573', '#4f46e5', '#0ea5e9', '#e5484d'];
    const lhRaw = parseFloat(cs.lineHeight);
    const lhAuto = isNaN(lhRaw);
    const lhRatio = lhAuto ? 1.6 : Math.round((lhRaw / fs) * 100) / 100;

    return (
      '<div class="ins-head"><span class="chip">' + tag + '</span><span class="ins-title">' +
      (isHead ? '标题' : tag === 'li' ? '列表项' : tag === 'a' || tag === 'button' ? '按钮 / 链接' : '文本块') +
      '</span></div>' +
      '<div class="ins-body">' +
      '<div class="field"><div class="field-label"><span>字号</span><b>' + fs + ' px</b></div>' +
      '<input type="range" min="10" max="72" step="1" value="' + fs + '" data-prop="fontSize"></div>' +
      '<div class="field"><div class="field-label"><span>文字颜色</span></div>' +
      '<div class="row"><input type="color" class="color-input" value="' + color + '" data-prop="color">' +
      '<div class="swatches">' +
      presets.map((c) => '<button class="sw" data-act="setColor" data-val="' + c + '" style="background:' + c + '" title="' + c + '"></button>').join('') +
      '</div></div></div>' +
      '<div class="field"><div class="field-label"><span>对齐方式</span></div>' + alignButtons(align, 'align') + '</div>' +
      '<div class="field"><div class="field-label"><span>行高</span><b>' + (lhAuto ? '自动' : lhRatio) + '</b></div>' +
      '<input type="range" min="100" max="250" step="5" value="' + Math.round(lhRatio * 100) + '" data-prop="lineHeight"></div>' +
      '</div>' +
      '<div class="ins-actions">' +
      '<button class="btn" data-act="link">' + ICON.link + ' 添加链接</button>' +
      '<button class="btn danger" data-act="deleteBlock">删除元素</button>' +
      '</div>'
    );
  }

  function imageInspector(el) {
    const pw = el.parentElement ? el.parentElement.getBoundingClientRect().width || 1 : 1;
    const w = el.getBoundingClientRect().width || 1;
    const pct = Math.max(5, Math.min(100, Math.round((w / pw) * 100)));
    const rad = parseInt(getComputedStyle(el).borderRadius, 10) || 0;
    const ml = el.style.marginLeft || '';
    const mr = el.style.marginRight || '';
    const centered = ml === 'auto' && mr === 'auto';
    const right = ml === 'auto' && mr !== 'auto';

    return (
      '<div class="ins-head"><span class="chip">img</span><span class="ins-title">图片</span></div>' +
      '<div class="ins-body">' +
      '<div class="thumb"><img src="' + esc(el.currentSrc || el.src) + '" alt=""></div>' +
      '<div class="field"><div class="field-label"><span>宽度</span><b>' + pct + '%</b></div>' +
      '<input type="range" min="10" max="100" step="1" value="' + pct + '" data-prop="width"></div>' +
      '<div class="field"><div class="field-label"><span>圆角</span><b>' + rad + ' px</b></div>' +
      '<input type="range" min="0" max="48" step="1" value="' + rad + '" data-prop="radius"></div>' +
      '<div class="field"><div class="field-label"><span>对齐方式</span></div>' +
      alignButtons(centered ? 'center' : right ? 'right' : 'left', 'imgAlign') + '</div>' +
      '<div class="field"><div class="field-label"><span>替代文本 alt</span></div>' +
      '<input class="input" data-prop="alt" value="' + esc(el.getAttribute('alt') || '') + '" placeholder="描述这张图片"></div>' +
      '</div>' +
      '<div class="ins-actions">' +
      '<button class="btn" data-act="replace">' + ICON.image + ' 替换图片</button>' +
      '<button class="btn danger" data-act="deleteBlock">删除图片</button>' +
      '</div>'
    );
  }

  function simpleInspector(el, title, note) {
    return (
      '<div class="ins-head"><span class="chip">' + el.tagName.toLowerCase() + '</span><span class="ins-title">' + title + '</span></div>' +
      '<div class="ins-body"><div class="ins-note">' + note + '</div></div>' +
      '<div class="ins-actions"><button class="btn danger block" data-act="deleteBlock">删除该元素</button></div>'
    );
  }

  function rgbToHex(rgb) {
    if (!rgb) return '#000000';
    if (rgb.charAt(0) === '#') return rgb;
    const m = String(rgb).match(/\d+(\.\d+)?/g);
    if (!m || m.length < 3) return '#000000';
    return (
      '#' +
      [m[0], m[1], m[2]]
        .map((v) => {
          const n = Math.max(0, Math.min(255, Math.round(Number(v))));
          return n.toString(16).padStart(2, '0');
        })
        .join('')
    );
  }

  function bindInspector() {
    els.inspector.addEventListener('input', (e) => {
      const prop = e.target.dataset && e.target.dataset.prop;
      if (!prop) return;
      applyProp(prop, e.target.value, e.target);
    });
    els.inspector.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      doAction(btn.dataset.act, btn.dataset.val);
    });
    els.inspector.addEventListener('mousedown', (e) => {
      if (e.target.closest('[data-act]')) e.preventDefault();
    });
  }

  function applyProp(prop, val, input) {
    const el = S.selected;
    if (!el) return;

    if (prop === 'fontSize') el.style.fontSize = val + 'px';
    if (prop === 'color') el.style.color = val;
    if (prop === 'lineHeight') el.style.lineHeight = val / 100;
    if (prop === 'width') {
      el.style.width = val + '%';
      el.style.height = 'auto';
      el.style.maxWidth = '100%';
    }
    if (prop === 'radius') el.style.borderRadius = val + 'px';
    if (prop === 'alt') el.setAttribute('alt', val);

    if (input && input.type === 'range') {
      const label = input.parentElement.querySelector('.field-label b');
      if (label) label.textContent = prop === 'lineHeight' ? Math.round(val / 100 * 100) / 100 : val + (prop === 'radius' ? ' px' : prop === 'width' ? '%' : ' px');
    }

    pushHistorySoon();
    saveSessionSoon();
    updateFloating();
    renderFloating();
  }

  /* =========================================================
     结构大纲
     ========================================================= */
  const SKIP_OUTLINE = { STYLE: 1, SCRIPT: 1, NOSCRIPT: 1, SVG: 1, PATH: 1, SPAN: 1, A: 1, STRONG: 1, EM: 1, B: 1, I: 1, U: 1, SMALL: 1, CODE: 1, BR: 1 };
  const CONTAINER = { DIV: 1, SECTION: 1, ARTICLE: 1, HEADER: 1, FOOTER: 1, MAIN: 1, NAV: 1, ASIDE: 1, FIGURE: 1 };

  function outlineMeta(el, tag) {
    const txt = (el.textContent || '').trim().replace(/\s+/g, ' ');
    if (/^H[1-6]$/.test(tag)) return { label: txt.slice(0, 34) || '标题' };
    if (tag === 'P') return txt ? { label: txt.slice(0, 34) } : null;
    if (tag === 'IMG') return { label: el.getAttribute('alt') || '图片' };
    if (tag === 'UL' || tag === 'OL') return { label: '列表 · ' + el.children.length + ' 项' };
    if (tag === 'BLOCKQUOTE') return { label: txt.slice(0, 28) || '引用块' };
    if (tag === 'TABLE') return { label: '表格' };
    if (tag === 'PRE') return { label: '代码块' };
    if (tag === 'HR') return { label: '分割线' };
    if (tag === 'VIDEO') return { label: '视频' };
    if (tag === 'IFRAME') return { label: '嵌入页' };
    if (tag === 'BUTTON') return { label: txt.slice(0, 20) || '按钮' };
    if (tag === 'FIGCAPTION') return { label: txt.slice(0, 24) || '图注' };
    if (CONTAINER[tag]) {
      if (el.querySelector('h1,h2,h3,h4')) return { label: '区块' };
      return null;
    }
    return null;
  }

  function buildOutline() {
    if (!S.hasDoc || !S.doc || !S.doc.body) {
      els.outline.innerHTML = '<div class="empty-mini">导入页面后，这里会列出标题与内容区块，点击即可定位。</div>';
      els.outlineCount.textContent = '';
      S.outlineItems = [];
      return;
    }

    const items = [];
    const walk = (node, depth) => {
      if (items.length > 200) return;
      const kids = node.children;
      for (let i = 0; i < kids.length; i++) {
        const el = kids[i];
        const tag = el.tagName;
        if (SKIP_OUTLINE[tag] || el.id === 'wb-editor-style') continue;
        const meta = outlineMeta(el, tag);
        if (meta) items.push({ el, depth, label: meta.label, tag: tag.toLowerCase() });
        if (depth < 4) walk(el, meta ? depth + 1 : depth);
      }
    };
    walk(S.doc.body, 0);

    S.outlineItems = items;
    els.outlineCount.textContent = items.length ? items.length + ' 项' : '';

    if (!items.length) {
      els.outline.innerHTML = '<div class="empty-mini">这个页面没有可识别的结构，<br>直接在画布中点击元素编辑即可。</div>';
      return;
    }

    els.outline.innerHTML = items
      .map(
        (it, i) =>
          '<div class="oitem" data-i="' + i + '" style="padding-left:' + (8 + it.depth * 11) + 'px">' +
          '<span class="tag">' + it.tag.toUpperCase().slice(0, 5) + '</span>' +
          '<span class="label">' + esc(it.label) + '</span>' +
          '</div>'
      )
      .join('');
  }

  function highlightOutline(el) {
    $$('.oitem', els.outline).forEach((n) => n.classList.remove('active'));
    if (!el) return;
    const idx = S.outlineItems.findIndex((it) => it.el === el);
    if (idx < 0) return;
    const node = els.outline.querySelector('.oitem[data-i="' + idx + '"]');
    if (!node) return;
    node.classList.add('active');

    const box = els.outline;
    const nb = node.getBoundingClientRect();
    const bb = box.getBoundingClientRect();
    if (nb.top < bb.top + 4) box.scrollTop += nb.top - bb.top - 6;
    else if (nb.bottom > bb.bottom - 4) box.scrollTop += nb.bottom - bb.bottom + 6;
  }

  function refreshOutlineSoon() {
    clearTimeout(S.timers.outline);
    S.timers.outline = setTimeout(() => {
      buildOutline();
      highlightOutline(S.selected);
    }, 600);
  }

  function bindSidebar() {
    els.outline.addEventListener('click', (e) => {
      const item = e.target.closest('.oitem');
      if (!item) return;
      const it = S.outlineItems[Number(item.dataset.i)];
      if (!it || !it.el) return;
      try {
        it.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } catch (err) {
        /* ignore */
      }
      select(it.el);
    });

    $('#insertGrid').addEventListener('click', (e) => {
      const tile = e.target.closest('[data-insert]');
      if (tile) doInsert(tile.dataset.insert);
    });
  }

  /* =========================================================
     输入 / 快捷键
     ========================================================= */
  function onDocInput(e) {
    const t = e.target;
    if (t && t.classList && t.classList.contains('form-control') && t.closest && t.closest('.gallery-row')) {
      galleryFilter(t);
      return;
    }
    pushHistorySoon();
    saveSessionSoon();
    updateDocMeta();
    onScroll();
    refreshOutlineSoon();
  }

  function onDocKey(e) {
    handleKey(e);
  }

  function bindKeys() {
    window.addEventListener('keydown', (e) => {
      const inModal = !els.modalMask.hidden;
      if (inModal) {
        if (e.key === 'Escape') closeModal();
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) els.modalOk.click();
        return;
      }
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      handleKey(e);
    });
  }

  function handleKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    const k = (e.key || '').toLowerCase();

    if (mod && k === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) {
      e.preventDefault();
      redo();
    } else if (mod && k === 's') {
      e.preventDefault();
      exportHTML();
    } else if (mod && k === 'b') {
      if (S.selected && S.mode === 'edit') {
        e.preventDefault();
        applyInline('bold');
      }
    } else if (mod && k === 'i') {
      if (S.selected && S.mode === 'edit') {
        e.preventDefault();
        applyInline('italic');
      }
    } else if (e.key === 'Escape') {
      if (S.mode === 'edit') deselect();
    }
  }

  /* =========================================================
     历史记录
     ========================================================= */
  function snapshot() {
    if (!S.doc || !S.doc.body) return '';
    const clone = S.doc.body.cloneNode(true);
    $$('[data-wb-hover]', clone).forEach((n) => n.removeAttribute('data-wb-hover'));
    $$('[data-wb-selected]', clone).forEach((n) => n.removeAttribute('data-wb-selected'));
    return clone.innerHTML;
  }

  function pushHistory() {
    const html = snapshot();
    if (!html) return;
    if (S.hIndex >= 0 && S.history[S.hIndex] === html) return;
    S.history = S.history.slice(0, S.hIndex + 1);
    S.history.push(html);
    if (S.history.length > 60) S.history.shift();
    S.hIndex = S.history.length - 1;
    updateHistButtons();
  }

  function pushHistorySoon() {
    clearTimeout(S.timers.hist);
    S.timers.hist = setTimeout(pushHistory, 420);
  }

  function restore(i) {
    if (i < 0 || i >= S.history.length || !S.doc) return;
    S.hIndex = i;
    deselect();
    clearHover();
    S.doc.body.innerHTML = S.history[i];
    updateHistButtons();
    buildOutline();
    updateDocMeta();
    saveSessionSoon();
  }

  function undo() {
    if (S.hIndex > 0) {
      pushHistory();
      restore(S.hIndex - 1);
      toast('已撤销');
    }
  }

  function redo() {
    if (S.hIndex < S.history.length - 1) restore(S.hIndex + 1);
  }

  function updateHistButtons() {
    els.undoBtn.disabled = !(S.hIndex > 0);
    els.redoBtn.disabled = !(S.hIndex < S.history.length - 1);
  }

  /* =========================================================
     顶栏交互
     ========================================================= */
  function bindTopbar() {
    els.undoBtn.addEventListener('click', undo);
    els.redoBtn.addEventListener('click', redo);

    els.deviceSeg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-device]');
      if (!b) return;
      setDevice(b.dataset.device);
    });

    els.previewBtn.addEventListener('click', togglePreview);
    els.exportBtn.addEventListener('click', exportHTML);
    $('#exportBtn2').addEventListener('click', exportHTML);
    els.fileChip.addEventListener('click', () => els.fileInput.click());

    window.addEventListener('resize', () => {
      updatePaperBadge();
      updateFloating();
    });
  }

  function setDevice(d) {
    S.device = d;
    $$('[data-device]', els.deviceSeg).forEach((b) => b.classList.toggle('active', b.dataset.device === d));
    els.paper.dataset.device = d;
    setTimeout(() => {
      updatePaperBadge();
      updateFloating();
    }, 200);
  }

  function togglePreview() {
    if (!S.hasDoc) {
      toast('请先导入一个页面');
      return;
    }
    S.mode = S.mode === 'edit' ? 'preview' : 'edit';
    const editing = S.mode === 'edit';
    if (S.doc && S.doc.body) S.doc.body.setAttribute('contenteditable', editing ? 'true' : 'false');
    els.previewBtn.classList.toggle('active', !editing);
    els.previewLabel.textContent = editing ? '预览' : '退出预览';
    if (!editing) {
      deselect();
      clearHover();
      toast('预览模式：链接与交互不会被触发');
    }
  }

  function updatePaperBadge() {
    const w = els.frame.clientWidth || 0;
    const h = els.frame.clientHeight || 0;
    els.paperW.textContent = w ? w + ' × ' + h : '—';
  }

  function updateDocMeta() {
    if (!S.doc || !S.doc.body) return;
    const count = S.doc.body.querySelectorAll('*').length;
    const text = (S.doc.body.innerText || '').trim();
    const chars = text.replace(/\s+/g, '').length;
    const imgs = S.doc.body.querySelectorAll('img').length;
    els.docMeta.textContent = count + ' 个元素 · ' + chars + ' 字 · ' + imgs + ' 张图';
  }

  function bindFrameEvents() {
    els.frame.addEventListener('mouseleave', clearHover);
    els.frame.addEventListener('load', () => {
      updatePaperBadge();
      if (!S.doc || !S.doc.body) return;
      updateFloating();
    });

    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => {
        updatePaperBadge();
        updateFloating();
        syncGalleryArrows();
      });
      ro.observe(els.frame);
    }
  }

  /* =========================================================
     导出
     ========================================================= */
  function serialize() {
    if (!S.doc) return '';
    const clone = S.doc.documentElement.cloneNode(true);
    const junk = clone.querySelector('#wb-editor-style');
    if (junk) junk.parentNode.removeChild(junk);

    $$('[contenteditable]', clone).forEach((n) => n.removeAttribute('contenteditable'));
    $$('*', clone).forEach((n) => {
      Array.prototype.slice.call(n.attributes).forEach((a) => {
        if (a.name.indexOf('data-wb-') === 0) n.removeAttribute(a.name);
      });
    });

    // 图集：导出后箭头 / 样本列表 / 搜索仍可用（纯自写脚本，无外部依赖）
    if (clone.querySelector('.wb-gallery')) {
      const body = clone.querySelector('body');
      if (body && !clone.querySelector('#wb-gallery-shim')) {
        const sc = clone.ownerDocument.createElement('script');
        sc.id = 'wb-gallery-shim';
        sc.textContent = '\n/* 图集左右滑动（由页面工坊导出时添加） */\n' + GALLERY_SHIM + '\n';
        body.appendChild(sc);
      }
    }

    let out = '<!DOCTYPE html>\n' + clone.outerHTML;
    out = out.replace(/\n{3,}/g, '\n\n');
    return out;
  }

  /* =========================================================
     文件夹 / 压缩包导入
     报告类页面通常是一整个目录：html + src/css + 一堆图片。
     这里把「拖入的文件夹」「选中的文件夹」「.zip」统一成资源包，
     再按相对路径把 css / 图片换成 blob URL，页面才真的能显示出来。
     ========================================================= */
  const MIME_MAP = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
    svg: 'image/svg+xml', bmp: 'image/bmp', ico: 'image/x-icon', avif: 'image/avif', tif: 'image/tiff',
    css: 'text/css', js: 'text/javascript', json: 'application/json', pdf: 'application/pdf',
    html: 'text/html', htm: 'text/html', txt: 'text/plain', xml: 'application/xml', csv: 'text/csv',
    woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
    eot: 'application/vnd.ms-fontobject', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg'
  };

  const extOf = (p) => {
    const m = /\.([a-z0-9]+)$/i.exec(String(p || '').split('#')[0].split('?')[0]);
    return m ? m[1].toLowerCase() : '';
  };
  const mimeOf = (p) => MIME_MAP[extOf(p)] || 'application/octet-stream';
  const isHtmlPath = (p) => /\.html?$/i.test(p || '');

  function createBundle(label, entries) {
    return { label: label || '资源包', entries: entries, urls: new Map(), reverse: new Map() };
  }

  /* 把引用解析成资源包内的路径（处理 .. / 绝对路径 / URL 编码） */
  function resolveRef(fromPath, ref) {
    let r = String(ref || '').trim();
    if (!r) return '';
    if (/^(https?:|data:|blob:|mailto:|tel:|javascript:|about:|#)/i.test(r)) return '';
    r = r.split('#')[0].split('?')[0];
    try { r = decodeURIComponent(r); } catch (e) { /* 保持原样 */ }
    r = r.replace(/\\/g, '/');
    const dir = fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/')) : '';
    const stack = r.startsWith('/') ? [] : dir.split('/').filter(Boolean);
    r.replace(/^\/+/, '').split('/').forEach((seg) => {
      if (!seg || seg === '.') return;
      if (seg === '..') stack.pop();
      else stack.push(seg);
    });
    return stack.join('/');
  }

  function bundleFind(bundle, path) {
    if (!path) return null;
    const k = String(path).replace(/^\/+/, '').toLowerCase();
    return bundle.entries.get(k) || null;
  }

  /* 资源 → blob URL（同一个文件只建一次） */
  async function bundleUrl(bundle, path) {
    const entry = bundleFind(bundle, path);
    if (!entry) return '';
    if (bundle.urls.has(entry.path)) return bundle.urls.get(entry.path);
    const bytes = await entry.getBytes();
    const url = URL.createObjectURL(new Blob([bytes], { type: mimeOf(entry.path) }));
    bundle.urls.set(entry.path, url);
    bundle.reverse.set(url, entry.path);
    return url;
  }

  function decodeText(bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (u8[0] === 0xef && u8[1] === 0xbb && u8[2] === 0xbf) return new TextDecoder('utf-8').decode(u8.subarray(3));
    if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8.subarray(2));
    if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder('utf-16be').decode(u8.subarray(2));
    const head = new TextDecoder('latin1').decode(u8.subarray(0, Math.min(u8.length, 4096)));
    const m = /charset\s*=\s*["']?([\w-]+)/i.exec(head);
    const cs = m ? m[1].toLowerCase() : 'utf-8';
    if (cs === 'gb2312' || cs === 'gbk' || cs === 'gb18030') {
      try { return new TextDecoder('gbk').decode(u8); } catch (e) { /* 退回 utf-8 */ }
    }
    return new TextDecoder('utf-8').decode(u8);
  }

  async function entryText(bundle, entry) {
    return decodeText(await entry.getBytes());
  }

  /* 把 css 里的 url() 与 @import 全部落地成本地资源 */
  async function rewriteCss(bundle, cssText, cssPath, depth) {
    let out = String(cssText || '');

    if (depth < 3) {
      const imports = out.match(/@import\s+(?:url\()?\s*['"]?[^'")\s;]+['"]?\s*\)?\s*[^;]*;/gi) || [];
      for (const full of imports) {
        const ref = (/@import\s+(?:url\()?\s*['"]?([^'")\s;]+)/i.exec(full) || [])[1];
        const sub = bundleFind(bundle, resolveRef(cssPath, ref));
        if (!sub) { out = out.replace(full, ''); continue; }
        const subCss = await rewriteCss(bundle, await entryText(bundle, sub), sub.path, depth + 1);
        out = out.replace(full, subCss);
      }
    }

    const urls = Array.from(new Set(out.match(/url\(\s*['"]?[^'")]+['"]?\s*\)/gi) || []));
    for (const full of urls) {
      const ref = (/url\(\s*['"]?([^'")]+)['"]?\s*\)/i.exec(full) || [])[1];
      if (!ref || /^(data:|blob:|https?:|about:)/i.test(ref.trim())) continue;
      const url = await bundleUrl(bundle, resolveRef(cssPath, ref.trim()));
      if (url) out = out.split(full).join('url("' + url + '")');
    }
    return out;
  }

  /* 单页资源落地：css 内联成 style，图片/附件换 blob */
  async function openBundlePage(bundle, htmlPath) {
    const entry = bundle.entries.get(String(htmlPath).toLowerCase());
    if (!entry) { toast('找不到这个页面'); return; }

    showBusy('正在准备页面资源…');
    try {
      const raw = await entryText(bundle, entry);
      const doc = new DOMParser().parseFromString(raw, 'text/html');

      if (!doc.body) { toast('这个页面没有内容'); hideBusy(); return; }

      // 1) <link rel=stylesheet> → 内联 <style>（里面 url() 已指向本地资源）
      for (const link of $$('link[href]', doc)) {
        const rel = (link.getAttribute('rel') || '').toLowerCase();
        if (rel.indexOf('stylesheet') < 0) continue;
        const cssEntry = bundleFind(bundle, resolveRef(entry.path, link.getAttribute('href')));
        if (!cssEntry) { link.parentNode.removeChild(link); continue; }
        const css = await rewriteCss(bundle, await entryText(bundle, cssEntry), cssEntry.path, 0);
        const style = doc.createElement('style');
        const media = link.getAttribute('media');
        if (media) style.setAttribute('media', media);
        style.textContent = css;
        link.parentNode.replaceChild(style, link);
      }

      // 2) 页面内联 <style> 里的 url()
      for (const st of $$('style', doc)) {
        if (!st.textContent || st.textContent.length > 300000) continue;
        st.textContent = await rewriteCss(bundle, st.textContent, entry.path, 0);
      }

      // 3) 图片 / 媒体
      const pairs = [
        ['img', 'src'], ['img', 'srcset'], ['source', 'src'], ['source', 'srcset'],
        ['video', 'poster'], ['video', 'src'], ['audio', 'src'], ['embed', 'src'], ['object', 'data']
      ];
      for (const [tag, attr] of pairs) {
        for (const el of $$(tag + '[' + attr + ']', doc)) {
          const val = el.getAttribute(attr);
          if (!val) continue;
          if (attr === 'srcset') {
            const parts = [];
            for (const piece of val.split(',')) {
              const seg = piece.trim().split(/\s+/);
              if (!seg[0]) continue;
              const url = await bundleUrl(bundle, resolveRef(entry.path, seg[0]));
              if (url) seg[0] = url;
              parts.push(seg.join(' '));
            }
            if (parts.length) el.setAttribute('srcset', parts.join(', '));
            continue;
          }
          const url = await bundleUrl(bundle, resolveRef(entry.path, val));
          if (url) el.setAttribute(attr, url);
        }
      }

      // 4) 指向本地附件的链接（pdf / xlsx），预览模式下也能点开
      for (const a of $$('a[href]', doc)) {
        const url = await bundleUrl(bundle, resolveRef(entry.path, a.getAttribute('href')));
        if (url) a.setAttribute('href', url);
      }

      // 5) 行内 style="background:url(...)"
      for (const el of $$('[style]', doc)) {
        const s = el.getAttribute('style');
        if (!s || s.toLowerCase().indexOf('url(') < 0) continue;
        el.setAttribute('style', await rewriteCss(bundle, s, entry.path, 0));
      }

      const html = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
      S.bundle = bundle;
      const fileName = entry.path.split('/').pop();
      loadDocument(html, fileName);
      hideBusy();
      toast('已导入 ' + fileName + '，点击页面中的文字即可编辑');
    } catch (err) {
      hideBusy();
      toast('页面解析失败：' + (err && err.message ? err.message : err));
    }
  }

  /* 从资源包导入后，侧栏出现「换页面」按钮 */
  function updateOtherPageBtn() {
    const btn = $('#otherPageBtn');
    if (!btn) return;
    const more = !!(S.bundle && bundleHtmlList(S.bundle).length > 1);
    btn.hidden = !more;
  }

  /* 挑一个 html 页面：非主页面时按"像不像主页"排序 */
  function bundleHtmlList(bundle) {
    const list = [];
    bundle.entries.forEach((e) => { if (isHtmlPath(e.path)) list.push(e.path); });
    const score = (p) => {
      let s = p.split('/').length * 10;
      if (/report/i.test(p)) s -= 30;
      if (/(^|\/)index\.html?$/i.test(p)) s -= 18;
      if (/result_tree/i.test(p)) s += 40;
      if (/\/src\/files\//i.test(p)) s += 20;
      return s;
    };
    list.sort((a, b) => score(a) - score(b) || a.localeCompare(b));
    return list;
  }

  function chooseBundlePage(bundle) {
    const list = bundleHtmlList(bundle);
    if (!list.length) {
      toast('这个资源包里没有 .html 页面');
      return;
    }
    if (list.length === 1) {
      openBundlePage(bundle, list[0]);
      return;
    }

    let picked = list[0];
    const shortPath = (p) => {
      const segs = p.split('/');
      return segs.length <= 2 ? p : '…/' + segs.slice(-2).join('/');
    };
    const rows = list
      .map((p, i) =>
        '<button type="button" class="pitem' + (i === 0 ? ' on' : '') + '" data-path="' + esc(p) + '" title="' + esc(p) + '">' +
        '<b>' + esc(p.split('/').pop()) + '</b><span>' + esc(shortPath(p)) + '</span></button>'
      )
      .join('');

    openModal({
      title: '选择要编辑的页面（共 ' + list.length + ' 个）',
      okText: '打开',
      body:
        '<input class="input" id="pickFilter" placeholder="输入关键词过滤，比如 report">' +
        '<div class="picklist" id="pickList">' + rows + '</div>' +
        '<div class="ins-note" style="margin-top:10px">默认选中主报告页；编号是它在资源包里的路径。</div>',
      onMount(root) {
        const listEl = root.querySelector('#pickList');
        listEl.addEventListener('click', (e) => {
          const item = e.target.closest('.pitem');
          if (!item) return;
          $$('.pitem', listEl).forEach((n) => n.classList.remove('on'));
          item.classList.add('on');
          picked = item.getAttribute('data-path');
        });
        root.querySelector('#pickFilter').addEventListener('input', (e) => {
          const q = e.target.value.trim().toLowerCase();
          $$('.pitem', listEl).forEach((n) => {
            n.hidden = !!q && n.getAttribute('data-path').toLowerCase().indexOf(q) < 0;
          });
        });
      },
      onOk() {
        closeModal();
        openBundlePage(bundle, picked);
      }
    });
  }

  /* ---------- 拖入 / 选择文件夹 ---------- */
  function dataTransferEntries(dt) {
    const out = [];
    if (!dt || !dt.items) return out;
    for (let i = 0; i < dt.items.length; i++) {
      const it = dt.items[i];
      if (it.kind !== 'file' || !it.webkitGetAsEntry) continue;
      try {
        const en = it.webkitGetAsEntry();
        if (en) out.push(en);
      } catch (e) { /* ignore */ }
    }
    return out;
  }

  async function walkEntry(entry, parentPrefix, out) {
    const path = (parentPrefix ? parentPrefix + '/' : '') + entry.name;
    if (entry.isFile) {
      const file = await new Promise((res, rej) => entry.file(res, rej));
      out.set(path.toLowerCase(), { path: path, size: file.size, getBytes: () => file.arrayBuffer() });
      return;
    }
    if (!entry.isDirectory) return;
    const reader = entry.createReader();
    const children = [];
    for (;;) {
      const batch = await new Promise((res, rej) => reader.readEntries(res, rej));
      if (!batch.length) break;
      Array.prototype.push.apply(children, batch);
    }
    for (const c of children) await walkEntry(c, path, out);
  }

  async function importFolder(entries) {
    showBusy('正在读取文件夹…');
    const map = new Map();
    let label = '';
    try {
      for (const en of entries) {
        if (!label) label = en.name;
        await walkEntry(en, '', map);
      }
    } catch (err) {
      hideBusy();
      toast('文件夹读取失败：' + (err && err.message ? err.message : err));
      return;
    }
    hideBusy();
    if (!map.size) { toast('文件夹是空的'); return; }
    chooseBundlePage(createBundle(label || '文件夹', map));
  }

  function bundleFromFileList(files, label) {
    const map = new Map();
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const path = String(f.webkitRelativePath || f.name).replace(/\\/g, '/');
      if (!path) continue;
      map.set(path.toLowerCase(), { path: path, size: f.size, getBytes: () => f.arrayBuffer() });
    }
    return createBundle(label, map);
  }

  /* ---------- zip（只解需要的那几个文件，不整包读进内存） ---------- */
  function decodeZipName(bytes, flag) {
    if (flag & 0x800) return new TextDecoder('utf-8').decode(bytes);
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e) {
      try { return new TextDecoder('gbk').decode(bytes); } catch (e2) { return new TextDecoder('utf-8').decode(bytes); }
    }
  }

  async function zipEntryBytes(file, localOff, compSize, method) {
    const headBuf = await file.slice(localOff, localOff + 30).arrayBuffer();
    const head = new DataView(headBuf);
    if (head.getUint32(0, true) !== 0x04034b50) throw new Error('zip 条目损坏');
    const start = localOff + 30 + head.getUint16(26, true) + head.getUint16(28, true);
    const comp = new Uint8Array(await file.slice(start, start + compSize).arrayBuffer());
    if (method === 0) return comp;
    if (method !== 8) throw new Error('不支持的压缩方式');
    const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function zipBundle(file) {
    const size = file.size;
    const tailLen = Math.min(size, 66000);
    const tailBuf = await file.slice(size - tailLen).arrayBuffer();
    const tail = new DataView(tailBuf);

    let eocd = -1;
    for (let i = tail.byteLength - 22; i >= 0; i--) {
      if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 zip 文件');

    const count = tail.getUint16(eocd + 10, true);
    const cdSize = tail.getUint32(eocd + 12, true);
    const cdOff = tail.getUint32(eocd + 16, true);
    if (count === 0xffff || cdOff === 0xffffffff) throw new Error('暂不支持 zip64 格式，请先解压成文件夹');

    const cdBuf = await file.slice(cdOff, cdOff + cdSize).arrayBuffer();
    const cd = new DataView(cdBuf);
    const bytes = new Uint8Array(cdBuf);
    const map = new Map();

    let p = 0;
    for (let i = 0; i < count; i++) {
      if (cd.getUint32(p, true) !== 0x02014b50) break;
      const flag = cd.getUint16(p + 8, true);
      const method = cd.getUint16(p + 10, true);
      const compSize = cd.getUint32(p + 20, true);
      const entrySize = cd.getUint32(p + 24, true);
      const nameLen = cd.getUint16(p + 28, true);
      const extraLen = cd.getUint16(p + 30, true);
      const commentLen = cd.getUint16(p + 32, true);
      const localOff = cd.getUint32(p + 42, true);
      const name = decodeZipName(bytes.subarray(p + 46, p + 46 + nameLen), flag);
      p += 46 + nameLen + extraLen + commentLen;

      if (!name || name.endsWith('/')) continue;
      const path = name.replace(/\\/g, '/').replace(/^\/+/, '');
      map.set(path.toLowerCase(), {
        path: path,
        size: entrySize,
        getBytes: () => zipEntryBytes(file, localOff, compSize, method)
      });
    }
    if (!map.size) throw new Error('压缩包是空的');
    return createBundle(file.name, map);
  }

  async function importZip(file) {
    showBusy('正在读取压缩包…');
    let bundle;
    try {
      bundle = await zipBundle(file);
    } catch (err) {
      hideBusy();
      toast('压缩包读取失败：' + (err && err.message ? err.message : err));
      return;
    }
    hideBusy();
    chooseBundlePage(bundle);
  }

  /* ---------- 忙碌提示（复用 toast，但不自动消失） ---------- */
  function showBusy(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(S.timers.toast);
  }

  function hideBusy() {
    els.toast.classList.remove('show');
  }

  function exportHTML() {
    if (!S.hasDoc) {
      toast('请先导入一个 HTML 文件');
      return;
    }
    deselect();
    const base = S.name.replace(/\.html?$/i, '') || 'page';

    showBusy('正在导出…');
    inlineBlobAssets(serialize())
      .then((html) => {
        hideBusy();
        const mb = html.length / 1024 / 1024;
        if (mb >= 25) {
          // 报告类页面图片多，先提醒一下体积再下载
          openModal({
            title: '导出的文件比较大',
            okText: '继续下载',
            body:
              '<div class="ins-note">这个页面引用了大量图片，导出的单个 HTML 约 <b>' + Math.round(mb) + ' MB</b>。' +
              '图片已全部内嵌，发给别人打开就能看，不用再附带文件夹。<br>文件较大时下载和转发会慢一些。</div>',
            onOk() {
              downloadHtml(html, base);
            }
          });
          return;
        }
        downloadHtml(html, base);
      })
      .catch((err) => {
        hideBusy();
        toast('导出失败：' + (err && err.message ? err.message : err));
      });
  }

  function downloadHtml(html, base) {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = base + '-edited.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 6000);
    toast('已导出 ' + base + '-edited.html');
  }

  /* 导出前把 blob: 资源换成 data URL，保证文件单独发出去也能看 */
  async function inlineBlobAssets(html) {
    const found = String(html).match(/blob:[^"')\s]+/g);
    if (!found) return html;

    const uniq = Array.from(new Set(found));
    const map = new Map();
    let done = 0;
    for (const u of uniq) {
      try {
        const blob = await (await fetch(u)).blob();
        map.set(u, await blobToDataUrl(blob));
      } catch (e) { /* 拿不到就保留原样 */ }
      done++;
      if (uniq.length > 12 && done % 6 === 0) showBusy('正在内嵌资源 ' + done + '/' + uniq.length);
    }
    return html.replace(/blob:[^"')\s]+/g, (m) => map.get(m) || m);
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  }

  /* =========================================================
     本地暂存
     ========================================================= */
  function saveSession() {
    if (!S.hasDoc) return;
    // 从文件夹 / 压缩包导入的页面里是 blob 资源，刷新后会失效，不做本地暂存
    if (S.bundle) return;
    clearTimeout(S.timers.save);
    S.timers.save = setTimeout(() => {
      try {
        const html = serialize();
        if (html.length > 3.5 * 1024 * 1024) return;
        localStorage.setItem('page-studio:last', JSON.stringify({ name: S.name, html: html, at: Date.now() }));
      } catch (e) {
        /* 存储超限时忽略 */
      }
    }, 900);
  }

  function saveSessionSoon() {
    saveSession();
  }

  function restoreSession() {
    let raw = null;
    try {
      raw = localStorage.getItem('page-studio:last');
    } catch (e) {
      return;
    }
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (!data || !data.html) return;
      loadDocument(data.html, data.name || '上次编辑.html');
      toast('已恢复上次编辑的页面');
    } catch (e) {
      /* ignore */
    }
  }

  /* =========================================================
     模态框 / Toast
     ========================================================= */
  function bindModal() {
    $('#modalClose').addEventListener('click', closeModal);
    $('#modalCancel').addEventListener('click', closeModal);
    els.modalMask.addEventListener('mousedown', (e) => {
      if (e.target === els.modalMask) closeModal();
    });
    els.modalOk.addEventListener('click', () => {
      const bodyEl = els.modalBody;
      if (S.modalOk && S.modalOk(bodyEl) === false) return;
      closeModal();
    });
  }

  function openModal(opts) {
    els.modalTitle.textContent = opts.title || '';
    els.modalBody.innerHTML = opts.body || '';
    els.modalOk.textContent = opts.okText || '确定';
    els.modalMask.hidden = false;
    S.modalOk = opts.onOk || null;
    if (opts.onMount) opts.onMount(els.modalBody);
    setTimeout(() => {
      const first = els.modalBody.querySelector('input:not([type=file]), textarea');
      if (first) first.focus();
    }, 60);
  }

  function closeModal() {
    els.modalMask.hidden = true;
    els.modalBody.innerHTML = '';
    S.modalOk = null;
  }

  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(S.timers.toast);
    S.timers.toast = setTimeout(() => els.toast.classList.remove('show'), 2200);
  }

  /* =========================================================
     示例页面
     ========================================================= */
  const SAMPLE_HTML =
    '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n<title>Lumen · 让创意快速落地</title>\n<style>\n' +
    '*{box-sizing:border-box}\n' +
    'body{margin:0;font-family:-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a;background:#fff;line-height:1.65;-webkit-font-smoothing:antialiased}\n' +
    '.nav{display:flex;align-items:center;justify-content:space-between;padding:16px 40px;border-bottom:1px solid #eef1f6;position:sticky;top:0;background:rgba(255,255,255,.93);backdrop-filter:blur(12px);z-index:5}\n' +
    '.logo{display:flex;align-items:center;gap:9px;font-weight:800;font-size:16px;letter-spacing:-.02em}\n' +
    '.logo i{width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,#6366f1,#a855f7);display:block}\n' +
    '.nav-links{display:flex;gap:26px;font-size:13.5px;color:#5b6472}\n' +
    '.nav-links a{text-decoration:none;color:inherit}\n' +
    '.nav-links a:hover{color:#4f46e5}\n' +
    '.nav-btn{padding:8px 16px;border-radius:9px;background:#0f172a;color:#fff;font-size:13px;text-decoration:none;font-weight:600}\n' +
    '.hero{padding:62px 40px 52px;text-align:center;background:radial-gradient(900px 360px at 50% -8%,#eef0ff,transparent 72%)}\n' +
    '.badge{display:inline-block;padding:5px 12px;border-radius:99px;background:#eef0ff;color:#4f46e5;font-size:12px;font-weight:600;margin-bottom:16px}\n' +
    'h1{font-size:44px;line-height:1.16;letter-spacing:-.03em;margin:0 0 16px;font-weight:800}\n' +
    'h1 em{font-style:normal;background:linear-gradient(115deg,#6366f1,#a855f7 55%,#ec4899);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}\n' +
    '.lead{font-size:16px;color:#5b6472;max-width:580px;margin:0 auto 26px}\n' +
    '.btns{display:flex;gap:11px;justify-content:center;margin-bottom:40px;flex-wrap:wrap}\n' +
    '.btn{padding:11px 22px;border-radius:10px;font-size:14px;font-weight:600;text-decoration:none;display:inline-block}\n' +
    '.btn-p{background:#4f46e5;color:#fff;box-shadow:0 12px 24px -12px rgba(79,70,229,.9)}\n' +
    '.btn-s{background:#fff;color:#0f172a;border:1px solid #e2e6ee}\n' +
    '.shot{max-width:860px;margin:0 auto;border-radius:14px;overflow:hidden;box-shadow:0 38px 70px -38px rgba(15,23,42,.42);border:1px solid #eef1f6}\n' +
    '.shot img{display:block;width:100%}\n' +
    '.section{padding:56px 40px 40px;max-width:1060px;margin:0 auto}\n' +
    '.sec-head{text-align:center;margin-bottom:34px}\n' +
    '.sec-head h2{font-size:27px;letter-spacing:-.02em;margin:0 0 8px}\n' +
    '.sec-head p{margin:0;color:#5b6472;font-size:14.5px}\n' +
    '.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}\n' +
    '.card{padding:22px;border:1px solid #eef1f6;border-radius:14px;background:#fff}\n' +
    '.ico{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:#eef0ff;color:#4f46e5;margin-bottom:14px;font-size:17px}\n' +
    '.card h3{margin:0 0 7px;font-size:15.5px}\n' +
    '.card p{margin:0;font-size:13.5px;color:#5b6472;line-height:1.7}\n' +
    '.split{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:center;padding:30px 40px 56px;max-width:1060px;margin:0 auto}\n' +
    '.split img{width:100%;border-radius:14px;display:block;box-shadow:0 28px 50px -32px rgba(15,23,42,.4)}\n' +
    '.split h2{font-size:25px;letter-spacing:-.02em;margin:0 0 12px}\n' +
    '.split p{color:#5b6472;font-size:14px;margin:0 0 18px}\n' +
    '.list{list-style:none;padding:0;margin:0}\n' +
    '.list li{position:relative;padding-left:24px;margin-bottom:9px;font-size:13.5px;color:#334155}\n' +
    '.list li::before{content:"";position:absolute;left:0;top:6px;width:13px;height:13px;border-radius:50%;background:#eef0ff;box-shadow:inset 0 0 0 4px #6366f1}\n' +
    '.cta{margin:0 40px 56px;padding:44px 30px;border-radius:20px;text-align:center;background:linear-gradient(120deg,#4f46e5,#7c3aed 60%,#a855f7);color:#fff}\n' +
    '.cta h2{margin:0 0 10px;font-size:26px;letter-spacing:-.02em}\n' +
    '.cta p{margin:0 0 22px;opacity:.86;font-size:14.5px}\n' +
    '.cta a{display:inline-block;padding:12px 26px;border-radius:10px;background:#fff;color:#4f46e5;font-weight:700;text-decoration:none;font-size:14px}\n' +
    'footer{padding:24px 40px;border-top:1px solid #eef1f6;display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:#8d95a3;flex-wrap:wrap;gap:10px}\n' +
    '@media(max-width:820px){.cards{grid-template-columns:1fr}.split{grid-template-columns:1fr;gap:24px}.nav-links{display:none}}\n' +
    '</style>\n</head>\n<body>\n' +
    '<header class="nav"><div class="logo"><i></i>Lumen</div><nav class="nav-links"><a href="#">功能</a><a href="#">工作流</a><a href="#">价格</a></nav><a class="nav-btn" href="#">免费试用</a></header>\n' +
    '<section class="hero"><span class="badge">v2.0 正式发布</span><h1>让每一个想法<br><em>十分钟内上线</em></h1><p class="lead">Lumen 把设计、内容与协作放在同一个画布上。不需要写代码，也能做出真正可用的产品页面。</p><div class="btns"><a class="btn btn-p" href="#">开始创建</a><a class="btn btn-s" href="#">观看演示</a></div><div class="shot"><img src="' +
    HERO_IMG() +
    '" alt="产品界面预览"></div></section>\n' +
    '<section class="section"><div class="sec-head"><h2>为快速迭代而生</h2><p>从第一版草图到正式上线，每一步都不用切换工具。</p></div><div class="cards"><div class="card"><div class="ico">✦</div><h3>可视化编辑</h3><p>所见即所得的编辑体验，改文字、换图片、调间距，全部即时生效。</p></div><div class="card"><div class="ico">⚡</div><h3>极速发布</h3><p>一键部署到全球节点，页面秒开，自动处理缓存与图片优化。</p></div><div class="card"><div class="ico">◈</div><h3>团队协作</h3><p>支持评论、版本与权限管理，让设计与研发在同一页面上对话。</p></div></div></section>\n' +
    '<section class="split"><div><h2>结构清晰，改起来才快</h2><p>页面结构以大纲形式呈现，点击任意区块即可定位，复杂的落地页也能轻松维护。</p><ul class="list"><li>自动识别标题层级与内容区块</li><li>支持批量调整字号、颜色与对齐</li><li>导出的 HTML 干净、无冗余代码</li></ul></div><img src="' +
    SPLIT_IMG() +
    '" alt="结构化编辑示意"></section>\n' +
    '<section class="cta"><h2>现在就开始你的第一个页面</h2><p>免费版包含全部基础功能，无需信用卡。</p><a href="#">创建免费账号</a></section>\n' +
    '<footer><span>© 2026 Lumen Studio</span><span>服务条款 · 隐私政策</span></footer>\n' +
    '</body>\n</html>';

  function HERO_IMG() {
    return (
      'data:image/svg+xml,' +
      encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 680'>" +
          "<defs><linearGradient id='a' x1='0' y1='0' x2='1' y2='1'>" +
          "<stop offset='0' stop-color='#6366f1'/><stop offset='.55' stop-color='#8b5cf6'/><stop offset='1' stop-color='#ec4899'/>" +
          "</linearGradient></defs>" +
          "<rect width='1200' height='680' fill='#f8f9ff'/>" +
          "<rect x='60' y='56' width='1080' height='568' rx='24' fill='url(#a)'/>" +
          "<circle cx='950' cy='470' r='190' fill='#ffffff' opacity='0.12'/>" +
          "<circle cx='250' cy='540' r='150' fill='#ffffff' opacity='0.1'/>" +
          "<rect x='150' y='180' width='430' height='26' rx='13' fill='#ffffff' opacity='0.88'/>" +
          "<rect x='150' y='232' width='300' height='26' rx='13' fill='#ffffff' opacity='0.55'/>" +
          "<rect x='150' y='320' width='164' height='46' rx='13' fill='#ffffff' opacity='0.95'/>" +
          "<rect x='700' y='150' width='360' height='380' rx='18' fill='#ffffff' opacity='0.18'/>" +
          "<rect x='740' y='200' width='280' height='16' rx='8' fill='#ffffff' opacity='0.55'/>" +
          "<rect x='740' y='236' width='200' height='16' rx='8' fill='#ffffff' opacity='0.35'/>" +
          "<rect x='740' y='300' width='280' height='150' rx='12' fill='#ffffff' opacity='0.22'/>" +
          '</svg>'
      )
    );
  }

  function SPLIT_IMG() {
    return (
      'data:image/svg+xml,' +
      encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'>" +
          "<rect width='800' height='600' fill='#eef0ff'/>" +
          "<rect x='70' y='80' width='660' height='90' rx='14' fill='#ffffff'/>" +
          "<rect x='70' y='200' width='660' height='120' rx='14' fill='#ffffff'/>" +
          "<rect x='70' y='350' width='420' height='130' rx='14' fill='#ffffff'/>" +
          "<rect x='510' y='350' width='220' height='130' rx='14' fill='#ffffff'/>" +
          "<rect x='70' y='80' width='10' height='90' rx='5' fill='#6366f1'/>" +
          "<rect x='70' y='200' width='10' height='120' rx='5' fill='#8b5cf6'/>" +
          "<rect x='120' y='112' width='230' height='18' rx='9' fill='#c9cdf5'/>" +
          "<rect x='120' y='240' width='330' height='18' rx='9' fill='#c9cdf5'/>" +
          "<rect x='120' y='278' width='470' height='14' rx='7' fill='#e6e8f5'/>" +
          "<rect x='120' y='302' width='380' height='14' rx='7' fill='#e6e8f5'/>" +
          "<circle cx='660' cy='125' r='22' fill='#eef0ff'/>" +
          '</svg>'
      )
    );
  }

  /* ---------------- 对外接口（便于嵌入或二次开发） ---------------- */
  window.PageStudio = {
    load: loadDocument,
    export: serialize,
    download: exportHTML,
    get state() {
      return S;
    }
  };

  /* ---------------- 启动 ---------------- */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
