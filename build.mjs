/**
 * 打包脚本：把 index.html + style.css + app.js 合成一个可独立分发的单文件
 * 用法：node build.mjs
 * 产物：dist/页面工坊.html
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

let html = read('index.html');
const css = read('style.css');
const js = read('app.js');

// 内联样式
if (!html.includes('href="style.css"')) throw new Error('index.html 里找不到 style.css 引用');
// 注意：替换串必须用函数返回，否则 JS 里的 $& / $` / $' 会被当成替换语法，把代码写坏
html = html.replace(
  /<link rel="stylesheet" href="style\.css">/,
  () => `<style>\n${css.trim()}\n</style>`
);

// 内联脚本（转义可能提前闭合标签的写法）
const safeJs = js.replace(/<\/script/gi, '<\\/script');
if (!html.includes('src="app.js"')) throw new Error('index.html 里找不到 app.js 引用');
html = html.replace(
  /<script src="app\.js"><\/script>/,
  () => `<script>\n${safeJs.trim()}\n</script>`
);

// 单文件版本加一行来源说明（不影响功能）
html = html.replace(
  '<meta name="color-scheme" content="light">',
  '<meta name="color-scheme" content="light">\n<!-- 单文件版：已内联全部样式与脚本，可离线双击使用 -->'
);

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', '页面工坊.html');
fs.writeFileSync(out, html, 'utf8');

const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log('已生成:', out);
console.log('  大小:', kb(Buffer.byteLength(html, 'utf8')));
console.log('  样式内联:', html.includes('<style>'), ' 脚本内联:', !html.includes('src="app.js"'));
