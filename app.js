(() => {
  const cfg = window.SSF_CONFIG || {};
  const ready = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes('PASTE_') && !cfg.SUPABASE_ANON_KEY.includes('PASTE_');
  const $ = id => document.getElementById(id);
  const form = $('participant-form'), position = $('position'), sector = $('sector'), participant = $('participant');
  const message = $('message'), continueButton = $('continue-button');
  if (!ready) { showMessage('Database setup is not complete yet. Please finish the Supabase setup in README.md.', 'error'); return; }
  const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  let chosen = null, scratchDone = false;
  function showMessage(text, type='') { message.textContent = text; message.className = `message ${type}`; }
  function fill(select, values, placeholder) { select.innerHTML = ''; const first = document.createElement('option'); first.value=''; first.textContent=placeholder; select.append(first); values.forEach(v => { const o=document.createElement('option'); o.value=v; o.textContent=v; select.append(o); }); }
  async function loadPositions() {
    const {data,error}=await db.rpc('ssf_get_positions'); if(error) return showMessage(error.message,'error');
    fill(position,(data||[]).map(x=>x.position),'Select your position');
  }
  position.addEventListener('change', async () => {
    fill(sector,[],'Loading sectors…'); fill(participant,[],'Select your name'); sector.disabled=true; participant.disabled=true; continueButton.disabled=true;
    if(!position.value) return fill(sector,[],'Select your sector');
    const {data,error}=await db.rpc('ssf_get_sectors',{p_position:position.value});
    if(error) return showMessage(error.message,'error'); fill(sector,(data||[]).map(x=>x.sector),'Select your sector'); sector.disabled=false; showMessage('');
  });
  sector.addEventListener('change', async () => {
    fill(participant,[],'Loading names…'); participant.disabled=true; continueButton.disabled=true;
    if(!sector.value) return fill(participant,[],'Select your name');
    const {data,error}=await db.rpc('ssf_get_available_people',{p_position:position.value,p_sector:sector.value});
    if(error) return showMessage(error.message,'error');
    participant.innerHTML='<option value="">Select your name</option>';
    (data||[]).forEach(person=>{const o=document.createElement('option');o.value=person.id;o.textContent=person.name;participant.append(o);});
    participant.disabled=false; if(!(data||[]).length) showMessage('All participants in this selection have already claimed their seats.','info'); else showMessage('');
  });
  participant.addEventListener('change',()=>{continueButton.disabled=!participant.value;});
  form.addEventListener('submit',async e=>{
    e.preventDefault(); if(!participant.value) return;
    continueButton.disabled=true; continueButton.querySelector('span').textContent='SECURING YOUR SEAT…'; showMessage('Please wait while we securely confirm your seat.','info');
    const {data,error}=await db.rpc('ssf_claim_seat',{p_participant_id:participant.value});
    continueButton.querySelector('span').textContent='CONFIRM & REVEAL MY SEAT';
    if(error || !data || !data.length){showMessage(error?.message||'This seat could not be reserved. Please refresh and try again.','error');continueButton.disabled=false;return;}
    chosen=data[0]; $('seat-number').textContent=chosen.seat_number; $('seat-person').textContent=chosen.name; $('confirmed-name').textContent=chosen.name; $('final-seat').textContent=chosen.seat_number;
    form.classList.add('hidden'); $('scratch-section').classList.remove('hidden'); showMessage('Your seat has been securely reserved. Scratch below to reveal it.','success'); setupScratch();
  });
  function setupScratch(){
    const canvas=$('scratch-canvas'), card=$('scratch-card'), ctx=canvas.getContext('2d');
    const rect=card.getBoundingClientRect(), ratio=Math.max(1,window.devicePixelRatio||1); canvas.width=rect.width*ratio; canvas.height=rect.height*ratio; ctx.scale(ratio,ratio);
    const w=rect.width,h=rect.height;
    const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#e6c77e');grad.addColorStop(.45,'#c99e4e');grad.addColorStop(1,'#f0d99c');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='rgba(255,255,255,.25)';ctx.lineWidth=1;for(let x=-h;x<w;x+=18){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+h,h);ctx.stroke();}
    ctx.fillStyle='#4a3518';ctx.textAlign='center';ctx.font='700 12px DM Sans';ctx.fillText('✦  SCRATCH HERE  ✦',w/2,h/2+4);
    ctx.globalCompositeOperation='destination-out';let drawing=false, erased=0;
    function point(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
    function scratch(e){if(!drawing)return;const p=point(e);ctx.beginPath();ctx.arc(p.x,p.y,22,0,Math.PI*2);ctx.fill();erased+=1;if(erased>34)reveal();}
    function reveal(){if(scratchDone)return;scratchDone=true;canvas.classList.add('scratched');setTimeout(()=>{canvas.style.display='none';$('final-confirmation').classList.remove('hidden');$('scratch-section').scrollIntoView({behavior:'smooth',block:'center'});},450);}
    canvas.addEventListener('pointerdown',e=>{drawing=true;canvas.setPointerCapture(e.pointerId);scratch(e);});canvas.addEventListener('pointermove',scratch);['pointerup','pointercancel','lostpointercapture'].forEach(ev=>canvas.addEventListener(ev,()=>drawing=false));
    canvas.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();reveal();}});canvas.tabIndex=0;
  }
  loadPositions();
})();
