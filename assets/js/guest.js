(() => {
  const endpoint = new URL('../../requests', document.currentScript.src)
  const today = new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Prague'})
  function connect(form,topic) {
    const button=form.querySelector('[type=submit]')
    const status=document.createElement('p')
    status.setAttribute('role','status')
    status.className='guest-status'
    form.append(status)
    const demo = !['localhost','127.0.0.1','[::1]'].includes(location.hostname)
    if (demo) {
      const note = document.createElement('p')
      note.className = 'demo-note'
      note.textContent = 'Portfolio demo · Nothing is sent or saved. Use sample details.'
      form.prepend(note)
      if (button.tagName === 'INPUT') button.value = 'Preview request'
      else button.textContent = 'Preview request'
    }
    form.addEventListener('submit',async event=>{
      event.preventDefault()
      event.stopImmediatePropagation()
      if(button.disabled)return
      if(demo){
        status.textContent = topic + ' · Form complete. This demo has not sent a request.'
        return
      }
      const data=Object.fromEntries(new FormData(form))
      if(topic==='Newsletter'){
        data.name=data['Newsletter-Name']
        data.email=data['Newsletter-Email']
        delete data['Newsletter-Name']
        delete data['Newsletter-Email']
      }
      button.disabled=true
      status.textContent='Saving request…'
      try {
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,topic,page:document.title})})
        if(response.status===422)throw new Error('Check your contact details and any dates, then try again.')
        if(response.status!==201)throw new Error()
        const reference=(await response.text()).slice(0,8)
        form.reset()
        status.textContent='Request saved · '+reference+(['Stay','Table','Event'].includes(topic)?' · Reservation pending confirmation.':'')
      } catch(error) {
        status.textContent=error.message.startsWith('Check')?error.message:'Unable to save. Please try again on the hotel server.'
      } finally {button.disabled=false}
    },true)
  }
  const newsletter=document.querySelector('#newsletter')
  if(newsletter)connect(newsletter,'Newsletter')
  const form=document.querySelector('form#email-form')
  if(form && form.elements['Room-type']){
    const start=form.elements['Check-in-date'], end=form.elements['Check-out-date']
    start.type=end.type='date'
    start.min=today
    function update(){
      end.min=new Date(Date.parse(start.value||today)+86400000).toISOString().slice(0,10)
      if(end.value<end.min)end.value=''
    }
    update()
    start.addEventListener('input',update)
    form.addEventListener('reset',()=>setTimeout(update))
    const field=form.elements['Room-type']
    const select=document.createElement('select')
    select.name=select.id=field.name
    select.className=field.className
    select.required=true
    select.add(new Option('Choose a room',''))
    for(const room of ['Velvet Room','Amber Suite','Corner Suite']){
      const chosen=document.title.startsWith(room)
      select.add(new Option(room,room,chosen,chosen))
    }
    field.replaceWith(select)
    connect(form,'Stay')
  }
  const dialog=document.createElement('dialog')
  dialog.className='guest'
  dialog.setAttribute('aria-labelledby','guest-title')
  dialog.setAttribute('data-lenis-prevent','')
  document.body.append(dialog)
  document.querySelectorAll('[data-request]').forEach(link=>link.addEventListener('click',event=>{
    event.preventDefault()
    event.stopImmediatePropagation()
    const topic=link.dataset.request
    const dining=['Table','Event'].includes(topic)
    dialog.innerHTML=`<button aria-label="Close" class="dismiss">×</button><small>AURELLE / PRAGUE</small>
      <h2 id="guest-title"></h2><form>
      <label>Full name<input name="name" autocomplete="name" required maxlength="150"></label>
      <label>Email<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
      ${dining?`<label>Date<input type="date" name="date" min="${today}" required></label>
      <label>Time in Prague<input type="time" name="time" required></label>
      <label>Guests<input type="number" name="guests" min="1" max="9999" required></label>`:''}
      ${topic==='Request a call'?'<label>Phone<input type="tel" name="phone" required minlength="7" maxlength="25"></label>':''}
      <label>Message<textarea name="message" maxlength="2000" ${topic==='Message us'?'required':''}></textarea></label>
      <button type="submit">Send request</button></form>`
    dialog.querySelector('h2').textContent=dining?topic+' request':topic
    dialog.querySelector('.dismiss').onclick=()=>dialog.close()
    connect(dialog.querySelector('form'),topic)
    dialog.showModal()
  },true))
})()
