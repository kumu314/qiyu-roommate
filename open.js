if(location.protocol==='file:'){
 document.body.innerHTML='<article class="guide"><h1>栖遇 · 先启动本地服务</h1><p>请先解压完整文件夹，双击同目录的「启动栖遇.cmd」。保留启动窗口，用浏览器访问窗口里显示的本机地址。</p><p>也可以在项目文件夹内打开终端运行 <code>node launch.mjs --no-open</code>。需要 Node.js 20 或以上版本。</p></article>'
}else{import('./ui.js')}
