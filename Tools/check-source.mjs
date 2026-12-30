// Inspect the committed tree before creating an archive. Report paths, never
// matching contents. Pattern checks complement manual review of the history.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

const privatePath=/(?:^|\/)(?:\.?build|\.git|\.env(?:\..*)?|\.themisto-bundle-id|node_modules|xcuserdata|\.DS_Store|[^/]*\.(?:app|key|p8|pem|p12|pfx|keychain(?:-db)?|provisionprofile|mobileprovision|zip|tar|log|sqlite|db))(?:\/|$)/i
const privateText=/(?:-----BEGIN (?:[A-Z0-9 ]+)?PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|sk-)[A-Za-z0-9_-]{30,}|AKIA[A-Z0-9]{16}|\/Users\/[^/\s]+\/|\/home\/[^/\s]+\/|https?:\/\/[^/\s:@]+:[^/\s@]+@)/i
const localCopy=/(?:\bpreview[B]ridge\b|\bcreate[S]ample\(|themisto[-](?:review|preview)\b)/i

const unpublished = /\b(?:b[e]ta(?:s)?|pre[- ]?release|release cand[i]date|private test[i]ng|private bu[i]lds?)\b|(?:^|[\/.\s-])rc\.\d+\b/i
export function checkEntry(path,mode,data){
  if(unpublished.test(path)||unpublished.test(data))return 'Review unpublished material'
  if(path==='CHANGELOG.md'){
    const headings=data.split(/\r?\n/).filter(line=>line.startsWith('## '))
    if(!headings.length||headings.some(line=>!/^## v\d+\.\d+\.\d+ \(build \d+\)$/.test(line)))
      return 'Only stable release headings are allowed'
  }
  if(mode!=='100644'&&mode!=='100755')return 'Only regular files are permitted'
  if(privatePath.test(path)||localCopy.test(path))return 'Local or sensitive file'
  if(privateText.test(data)||localCopy.test(data))return 'Review potentially private content'
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const git=(...args)=>execFileSync('git',args,{maxBuffer:32*1024*1024}).toString('latin1')
  const entries=git('ls-tree','-rz','--full-tree',process.argv[2]||'HEAD').split('\0').filter(Boolean)
  for(const entry of entries){
    const tab=entry.indexOf('\t')
    const [mode,type,id]=entry.slice(0,tab).split(' ')
    const path=entry.slice(tab+1)
    const reason=checkEntry(path,mode,type==='blob'?git('cat-file','blob',id):'')
    if(reason){
      console.error(reason,JSON.stringify(path))
      process.exitCode=1
    }
  }
  if(!process.exitCode)console.log('Source checks passed for',entries.length,'files')
}
