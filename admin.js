(() => {
  const cfg=window.SSF_CONFIG||{}, ready=cfg.SUPABASE_URL&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_URL.includes('PASTE_')&&!cfg.SUPABASE_ANON_KEY.includes('PASTE_');
  const $=id=>document.getElementById(id); if(!ready){$('login-message').textContent='Complete Supabase configuration first. See README.md.';return;}
  const db=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);let records=[];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function msg(id,t,type=''){ $(id).textContent=t;$(id).className=`message ${type}`; }
  $('login-form').addEventListener('submit',async e=>{e.preventDefault();const {error}=await db.auth.signInWithPassword({email:$('admin-email').value,password:$('admin-password').value});if(error)return msg('login-message',error.message,'error');await checkSession();});
  $('logout-button').addEventListener('click',async()=>{await db.auth.signOut();$('dashboard').classList.add('hidden');$('login-panel').classList.remove('hidden');});
  $('refresh-button').addEventListener('click',loadRecords);$('search-input').addEventListener('input',render);$('status-filter').addEventListener('change',render);$('sector-filter').addEventListener('change',render);$('export-button').addEventListener('click',exportCsv);

  // Add Reset All button dynamically next to Export CSV (no need to edit admin.html!)
  const exportBtn=$('export-button');
  if(exportBtn && !$('reset-all-button')){
    const resetBtn=document.createElement('button');
    resetBtn.id='reset-all-button';
    resetBtn.type='button';
    resetBtn.textContent='Reset all';
    resetBtn.className=exportBtn.className;
    resetBtn.style.cssText='background:#fff5f5;color:#b42318;border:1px solid #f0b4b0;';
    resetBtn.addEventListener('click',resetAllAttendance);
    exportBtn.insertAdjacentElement('afterend',resetBtn);
  }

  async function resetAllAttendance(){
    const typed=window.prompt('This will CLEAR all attendance & seat claims and reset everyone to "Not present".\nType RESET to confirm:');
    if(typed!=='RESET') return;
    const btn=$('reset-all-button');
    if(btn) btn.disabled=true;
    msg('admin-message','Resetting all attendance and seat claims…','info');
    const {data,error}=await db.rpc('ssf_reset_all_attendance');
    if(btn) btn.disabled=false;
    if(error) return msg('admin-message',error.message||'Could not reset attendance. Make sure you ran the Reset SQL in Supabase.','error');
    await loadRecords();
    msg('admin-message',`Reset complete. All ${data??records.length} participants are back to initial state.`,'success');
  }

  async function checkSession(){const {data}=await db.auth.getSession();if(data.session){$('login-panel').classList.add('hidden');$('dashboard').classList.remove('hidden');await loadRecords();}}
  async function loadRecords(){msg('admin-message','Refreshing participant list…','info');const {data,error}=await db.from('participants').select('id,serial_no,name,position,sector,seat_number,is_present,is_claimed,claimed_at').order('serial_no');if(error)return msg('admin-message',error.message,'error');records=data||[];const sectors=[...new Set(records.map(r=>r.sector))].sort();const sel=$('sector-filter'),old=sel.value;sel.innerHTML='<option value="all">All sectors</option>'+sectors.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');sel.value=sectors.includes(old)?old:'all';render();msg('admin-message','Attendance data is up to date.','success');}
  function render(){const term=$('search-input').value.trim().toLowerCase(),status=$('status-filter').value,sec=$('sector-filter').value;const filtered=records.filter(r=>(sec==='all'||r.sector===sec)&&(status==='all'||(status==='present'?r.is_present:!r.is_present))&&[r.name,r.seat_number,r.position,r.sector].some(v=>String(v).toLowerCase().includes(term)));
    const present=records.filter(r=>r.is_present).length,total=records.length;$('total-count').textContent=total;$('present-count').textContent=present;$('absent-count').textContent=total-present;$('attendance-rate').textContent=total?Math.round(present/total*100)+'%':'0%';$('showing-count').textContent=`Showing ${filtered.length} of ${total} participants`;
    $('participant-rows').innerHTML=filtered.length?filtered.map(r=>`<tr><td>${r.serial_no}</td><td class="name-cell">${esc(r.name)}</td><td>${esc(r.position)}</td><td>${esc(r.sector)}</td><td><span class="seat-pill">${esc(r.seat_number)}</span></td><td><span class="status-pill ${r.is_present?'is-present':'is-absent'}">${r.is_present?'✓ Present':'✕ Not present'}</span></td><td><button class="row-action ${r.is_present?'undo-action':'mark-action'}" data-id="${r.id}" data-next="${!r.is_present}">${r.is_present?'Mark absent':'✓ Mark present'}</button></td></tr>`).join(''):'<tr><td colspan="7" class="empty-cell">No matching participants found.</td></tr>';
    document.querySelectorAll('.row-action').forEach(b=>b.addEventListener('click',()=>setAttendance(b.dataset.id,b.dataset.next==='true')));
  }
  async function setAttendance(id,next){const b=document.querySelector(`.row-action[data-id="${id}"]`);if(b)b.disabled=true;const {error}=await db.from('participants').update({is_present:next}).eq('id',id);if(error){msg('admin-message',error.message,'error');if(b)b.disabled=false;return;}await loadRecords();}
  function exportCsv(){const header=['No','Name','Position','Sector','Seat','Attendance'];const lines=[header,...records.map(r=>[r.serial_no,r.name,r.position,r.sector,r.seat_number,r.is_present?'Present':'Not present'])];const csv=lines.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='SSF-Council-Attendance.csv';a.click();URL.revokeObjectURL(a.href);}
  db.auth.onAuthStateChange((_event,session)=>{if(!session){$('dashboard').classList.add('hidden');$('login-panel').classList.remove('hidden');}});checkSession();
})();
