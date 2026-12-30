// Only run by the signed helper. No browser input is evaluated as script.
function run(argv) {
  const mail = Application("com.apple.mail");
  const [action, key, argument] = argv;
  const error = message => JSON.stringify({error:message});
  if (!mail.running()) return error("Open Mail to load both inboxes.");
  function read(getter, fallback) {
    try { const value=getter(); return value==null?fallback:value; } catch { return fallback; }
  }
  try {
    if(action==="accounts"){
      const accounts=[];
      for(const a of mail.accounts()){
        if(!read(()=>a.enabled(),true)) continue;
        const name=read(()=>a.name(),"");
        const path=[name, read(()=>a.serverName(),""), read(()=>a.emailAddresses().join(" "),""),read(()=>String(a.class()),"")].join(" ").toLowerCase();
        const provider=/gmail|googlemail|google\.com|\bgoogle\b/.test(path)?"Gmail":/icloud|@me\.com|@mac\.com|mail\.me\.com/.test(path)?"iCloud":"";
        if(provider) accounts.push({id:String(a.id()),name:name||provider,provider});
      }
      return JSON.stringify({accounts});
    }
    const a=mail.accounts().find(candidate=>String(candidate.id())===key);
    if(!a)return error("This mail account is unavailable. Refresh accounts in Settings.");
    let box;
    for(const name of ["INBOX","Inbox","InBox"]){
      const current=a.mailboxes.byName(name);
      if(read(()=>current.exists(),false)){box=current;break;}
    }
    if(!box) box=mail.inbox().mailboxes().find(b=>read(()=>String(b.account().id())===key,false));
    if(!box) return error("Mail couldn’t find this account’s inbox. Refresh the accounts in Settings.");
    const messages=box.messages;
    if(action==="list") {
      const offset=Number(argument)||0, size=messages.length, end=Math.min(size,offset+15);
      const rows=[];
      for(let i=offset;i<end;i++) {
        try {
          const m=messages[i], id=String(m.id());
          const time=m.dateReceived().getTime();
          rows.push({id,time,from:String(m.sender()||""),title:String(m.subject()||"(No subject)"),unread:!m.readStatus()});
        } catch(e) { if(e.errorNumber===-1743)throw e; }
      }
      if(!rows.length && end>offset)return error("Mail couldn’t read the inbox. Check that the account is online.");
      return JSON.stringify({rows,more:end<size});
    }
    const m=messages.byId(Number(argument));
    if(String(m.id())!==argument || String(m.mailbox().account().id())!==key)
      return error("This message has moved. Refresh the inbox.");
    if(action==="open"){
      mail.open(m);mail.activate();return JSON.stringify({opened:true});
    }
    if(action==="read"){
      const text=m.content();
      if(typeof text!=="string" || !text.trim())return error("Mail hasn’t provided a text body. Open the original in Mail.");
      return JSON.stringify({body:text});
    }
    return error("Unsupported request.");
  } catch (e) {
    return error(e.errorNumber===-1743?"Allow Themisto to control Mail in System Settings › Privacy & Security › Automation.":"Mail couldn’t find this item. Refresh the inbox or open Mail.");
  }
}
