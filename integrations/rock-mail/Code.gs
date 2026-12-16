// Rock Interviews. Run setup once as the sending account.
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ROCK_MAIL_SECRET')) {
    props.setProperty('ROCK_MAIL_SECRET', Utilities.getUuid() + Utilities.getUuid());
  }
  console.log('Remaining recipients: ' + MailApp.getRemainingDailyQuota());
}

function reply(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const fail = () => reply({ok:false});
  try {
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty('ROCK_MAIL_SECRET');
    if (!secret || !e.postData || e.postData.contents.length > 18000) return fail();
    const {data, signature} = JSON.parse(e.postData.contents);
    if (typeof data !== 'string' || typeof signature !== 'string') return fail();
    const mac = Utilities.base64Encode(Utilities.computeHmacSha256Signature(data, secret, Utilities.Charset.UTF_8));
    if (mac.length !== signature.length) return fail();
    let diff = 0;
    for (let i=0; i<mac.length; i++) diff |= mac.charCodeAt(i) ^ signature.charCodeAt(i);
    if (diff !== 0) return fail();
    const {to, subject, text, html, id, time} = JSON.parse(data);
    const now = Date.now();
    if (!Number.isFinite(time) || Math.abs(now-time)>300000 || !/^[0-9a-f-]{36}$/.test(id)) return fail();
    if (!/^[^<>,;\s@]+@[^<>,;\s@]+\.[a-z]{2,}$/i.test(to) || !/^Rock Interviews \| [a-z ]+$/i.test(subject)) return fail();
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(3500)) return reply({ok:false,retry:true});
    try {
      const key = 'sent_' + id;
      const prior = props.getProperty(key);
      if (prior) return reply({ok:prior !== 'sending',id});
      if (!MailApp.getRemainingDailyQuota()) return fail();
      const all = props.getProperties();
      Object.keys(all).forEach(k => {
        if (k.startsWith('sent_') && Number(all[k]) < now-86400000) props.deleteProperty(k);
      });
      props.setProperty(key,'sending');
      try {
        MailApp.sendEmail({to,subject,body:text,htmlBody:html,name:'Rock Interviews'});
      } catch (err) {
        props.deleteProperty(key);
        return reply({ok:false,retry:true});
      }
      props.setProperty(key,String(now));
      return reply({ok:true,id});
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return fail();
  }
}
