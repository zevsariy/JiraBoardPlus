const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),context=vm.createContext({});
for(const name of ['work-calendar-core','board-core'])vm.runInContext(fs.readFileSync(path.join(root,'src',name+'.js'),'utf8'),context);
const source='// Generated from JbpBoard.jiraStyles by scripts/build-jira-palettes.cjs.\n'+'globalThis.JbpJiraPalettes??='+JSON.stringify(context.JbpBoard.jiraStyles)+';\n';
fs.writeFileSync(path.join(root,'src/jira-palettes.js'),source);
