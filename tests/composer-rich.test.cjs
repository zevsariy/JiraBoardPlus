const {test}=require('node:test'),assert=require('node:assert/strict');require('../src/composer-rich.js');
test('wiki formatting renders as safe HTML while template variables stay literal',()=>{
 const h=JbpComposerRich.html('h2. Goal\n*bold* and _italic_ {{Goal}}\n* one\n* two\n# numbered\nbq. quote\n{code}\n<script>x</script>\n{code}\n[Docs|https://example.test]');
 for(const x of ['<h2>Goal</h2>','<strong>bold</strong>','<em>italic</em>','{{Goal}}','<ul>','<ol>','<blockquote>','&lt;script&gt;','href="https://example.test"'])assert.ok(h.includes(x),x);
 assert.equal(JbpComposerRich.html('{{release_name}} {{team_name}}'),'<p>{{release_name}} {{team_name}}</p>');
 assert.equal(JbpComposerRich.html('[{{Goal}}|https://example.test]'),'<p><a href="https://example.test">{{Goal}}</a></p>');
 assert.ok(!h.includes('<script>'));assert.ok(!JbpComposerRich.html('[bad|javascript:alert(1)]').includes('<a '));
});
test('complex legacy markup is detected instead of silently rewritten by visual editing',()=>{
 for(const source of ['{panel}x{panel}','||heading||','** nested','!image.png!','{code:java}\nx\n{code}'])assert.equal(JbpComposerRich.supported(source),false,source);
 assert.equal(JbpComposerRich.supported('h2. {{Goal}}\n{{#if Extra}}\n* Text\n{{/if}}'),true);
});
