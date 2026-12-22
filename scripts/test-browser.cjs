// Offline regression suite. Individual tests intercept Jira requests with fixtures.
const {spawnSync}=require('node:child_process');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
mkdirSync(path.join(root,'test-output'),{recursive:true});
const tests=['swimlanes-schedule-browser','swimlanes-browser','duration-format-browser','workspace-fields-performance-browser','quick-navigation-idle-browser','native-refresh-idle-browser','lazy-markdown-browser','shadow-theme-performance-browser','lazy-card-date-browser','rich-card-performance-browser','workspace-yield-browser','hub-performance-browser','composer-layout-browser','compact-jira11-browser','global-hub-browser','compact-panel-browser','compact-board-browser','native-dashboard-browser','type-comparison-browser','work-calendar-browser','template-builder-browser','native-templates-browser','composer-aui-browser','composer-rich-browser','composer-rich-transfer-browser','template-fields-browser','template-fields-extension-browser','jira-template-context-browser','issue-library-browser','issue-assistant-browser','quick-navigation-browser','personal-workspace-browser','composer-browser','board-workspace-browser','flow-insights-browser','metrics-export-browser','analytics-browser','performance-dom-browser','jira-style-browser','restore-browser','settings-center-browser','diagnostics-browser','control-browser','control-board-browser','browser','active-board-browser','board-load-browser','native-refresh-browser','board-regression','parents-browser','card-fields-browser','report-browser','sprint-browser','capacity-browser','metrics-browser','multi-project-browser','dashboard-browser','tools-browser','roadmap-browser','ai-browser','jira-ui-browser','onboarding-browser','guided-onboarding-browser','ui-browser','team-settings-browser','embedded-browser','extension-smoke'];
const failed=[];
for(const name of tests){
  console.log(`\n[Browser test] ${name}`);
  const result=spawnSync(process.execPath,[path.join(root,'tests',name+'.cjs')],{cwd:root,stdio:'inherit',timeout:180000,env:process.env});
  if(result.error)console.error(result.error.message);
  if(result.status!==0)failed.push(name);
}
console.log(`\nBrowser tests: ${tests.length-failed.length}/${tests.length} passed.`);
if(failed.length){console.error('Failed: '+failed.join(', '));process.exitCode=1;}
