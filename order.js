(() => {
  'use strict';

  const find = id => document.getElementById(id);
  const booking = find('booking'), editor = find('composition');
  const form = find('order'), result = find('receipt'), issue = find('issue');
  const day = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Moscow'});
  const plural = new Intl.PluralRules('ru');
  const events = {wedding:'Свадьба', meeting:'Встреча', party:'Праздник', other:'Другое'};
  const types = {rolls:'Rolls-Royce', maybach:'Maybach', w221:'Mercedes W221',
    w222:'Mercedes W222', w223:'Mercedes W223', vclass:'Mercedes V-Класс'};
  const keys = Object.keys(types);
  const three = {rolls:1, maybach:2};
  // 79 opens on a Maybach. The caption specifies all nine vehicles.
  const byFrame = {
    '79': {rolls:4, maybach:1, w222:2, w223:1, vclass:1},
    '02': three, '03': {rolls:2}, arch: {rolls:2}, '05': {rolls:2},
    '23': {rolls:2}, '29': {rolls:2}, '37': {w222:1}, '60': {rolls:1},
    '31': {rolls:1}, '25': {rolls:1}, '52': {rolls:1}, leather: {rolls:1}
  };
  const history=[];
  let cars, example, copyTimer, pending=false;
  const emit = (name,detail) => window.dispatchEvent(new CustomEvent(name,{detail}));
  const lineup = (counts=cars) => keys.filter(k => counts[k])
    .map(k => types[k] + (counts[k] > 1 ? ' × ' + counts[k] : ''))
    .join(', ') || 'Прошу Нурислама подобрать автомобили';
  const total = () => Object.values(cars).reduce((n,m)=>n+m,0);

  const rows = keys.map(k => {
    const row = document.createElement('div');
    row.dataset.model = k;
    const title = document.createElement('span');
    title.textContent = types[k];
    row.append(title);
    const output = document.createElement('output');
    output.setAttribute('aria-label',types[k]);
    const step = n => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = n === 1 ? '+' : '−';
      b.dataset.step = n;
      b.setAttribute('aria-label',(n===1 ? 'Добавить ' : 'Убрать ') + types[k]);
      b.onclick = () => pick({...cars,[k]:cars[k]+n});
      return b;
    };
    const remove = step(-1), add = step(1);
    row.append(remove,output,add);
    find('counts').append(row);
    return {k,output,remove,add,row};
  });

  function pick(group={},remember=true) {
    if (pending) return;
    const next = Object.fromEntries(keys.map(k => [k, Math.min(20, Math.max(0, Math.trunc(Number(group?.[k]))||0))]));
    const changed = !cars || keys.some(k => cars[k] !== next[k]);
    if(cars&&changed&&remember){
      history.push({...cars});
      if(history.length>60)history.shift();
    }
    find('undoCars').disabled=!history.length;
    cars = next;
    for(const kit of document.querySelectorAll('[data-kit]')){
      const wanted=kit.dataset.kit==='1'?{rolls:1}:kit.dataset.kit==='3'?three:byFrame['79'];
      kit.setAttribute('aria-pressed',String(keys.every(t=>cars[t]===(wanted[t]||0))));
    }
    for (const {k,output,remove,add,row} of rows) {
      if (output.value !== String(cars[k])) output.value = cars[k];
      remove.disabled = !cars[k];
      add.disabled = cars[k] >= 20;
      row.classList.toggle('included',cars[k]>0);
    }
    const n=total(), noun = {one:'машина',few:'машины',many:'машин'}[plural.select(n)];
    find('amount').textContent = n ? n+' '+noun : 'Подбор автомобилей';
    const summary = find('summary');
    summary.replaceChildren();
    if (!n) summary.textContent = lineup();
    else lineup().split(', ').forEach((item,i) => {
      const label = document.createElement('span');
      label.textContent = item;
      if (i) summary.append(', ');
      summary.append(label);
    });
    find('resetCars').disabled = !n;
    find('composeHint').textContent = n
      ? 'Укажите желаемый состав. Наличие машин на вашу дату уточнит Нурислам.'
      : 'Если оставить список пустым, Нурислам поможет подобрать автомобили по вашей заявке.';
    if (changed) emit('lineup',{...cars});
  }

  function attach(frame) {
    example = frame || null;
    const box = find('example');
    box.hidden = !example;
    booking.classList.toggle('withExample',!!example);
    if (example) {
      box.querySelector('img').src = frame.url;
      box.querySelector('a').href = frame.link;
      box.querySelector('span').textContent = 'Как в кадре «'+frame.title+'»';
      if (byFrame[frame.id]) pick(byFrame[frame.id]);
    }
    form.elements.comment.maxLength = 1000 - reference().length;
    form.elements.comment.setCustomValidity('');
  }
  function reference() {
    return example ? 'Кадр «'+example.title+'» '+example.link+'\n' : '';
  }

  // Native pickers stay accessible. The resting label always shows the value
  // actually selected, even in WebKit where an empty field can look prefilled.
  const dateFields = ['date','time'].map(name => {
    const input = form.elements[name];
    const display = document.createElement('span');
    display.setAttribute('aria-hidden','true');
    input.parentElement.classList.add('paperDate');
    input.after(display);
    const update = () => {
      const value = input.value;
      display.classList.toggle('hasValue',!!value);
      display.textContent = name==='date'
        ? (value ? value.split('-').reverse().join('.') : 'Выберите дату')
        : (value || 'Не указано');
    };
    input.addEventListener('input',update);
    input.addEventListener('change',update);
    input.addEventListener('blur',update);
    return update;
  });
  function reset() {
    form.reset();
    dateFields.forEach(update=>update());
    form.querySelectorAll('input,textarea').forEach(el => el.setCustomValidity(''));
    attach(null);
    issue.textContent = '';
    find('letter').textContent = '';
    find('send').removeAttribute('href');
    clearTimeout(copyTimer);
    find('copy').textContent = 'Скопировать текст';
    booking.setAttribute('aria-labelledby','orderTitle');
    result.hidden = true;
    form.hidden = false;
  }

  // Replacing a sheet preserves the previous form and its scroll position.
  // The courtyard only needs to recenter once the last sheet is closed.
  function show(dialog) {
    const first = !booking.open && !editor.open;
    if (!dialog.open) {
      dialog.showModal();
      dialog.scrollTop = 0;
      if (first) emit('paper',true);
    }
  }
  function open(frame) {
    if (pending) return;
    if (!result.hidden) reset();
    if (frame !== undefined) {
      const id = typeof frame === 'object' ? frame?.id : frame;
      const item = frames.find(f=>f.id===String(id).padStart(2,'0'));
      attach(item);
    }
    form.elements.date.min = day.format(new Date());
    dateFields.forEach(update=>update());
    show(booking);
    if (editor.open) editor.close();
  }
  function edit() {
    if (pending) return;
    if (booking.open) booking.classList.add('underPaper');
    find('applyCars').textContent=booking.open?'Вернуться к заявке':'Показать во дворе';
    show(editor);
  }

  for (const d of [booking,editor]) {
    const leave = () => { if (!pending) d.close(); };
    d.querySelector('[data-dismiss]').onclick = leave;
    d.addEventListener('cancel', e=>{if (pending) e.preventDefault()});
    d.addEventListener('close',()=>{
      if (d === editor && !editor.open) {
        booking.classList.remove('underPaper');
        if (booking.open && !form.hidden) find('editCars').focus({preventScroll:true});
      }
      if (!booking.open && !editor.open) emit('paper',false);
    });
    const outside = e => {
      const r = d.getBoundingClientRect();
      return e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom;
    };
    let down = false;
    d.addEventListener('pointerdown',e=>{down = outside(e)});
    d.addEventListener('click',e=>{if (down && e.target===d && outside(e)) leave(); down=false});
  }
  find('undoCars').onclick=()=>{if(history.length)pick(history.pop(),false)};
  for(const kit of document.querySelectorAll('[data-kit]'))kit.onclick=()=>pick(kit.dataset.kit==='1'?{rolls:1}:kit.dataset.kit==='3'?three:byFrame['79']);
  find('editCars').onclick = edit;
  find('applyCars').onclick = () => editor.close();
  find('helpCars').onclick = () => { pick({}); if (!booking.open) open(); else editor.close(); };
  find('resetCars').onclick = () => pick({});
  find('example').querySelector('button').onclick = () => { attach(null); find('editCars').focus(); };
  find('restart').onclick = () => { reset(); booking.scrollTop=0; find('orderTitle').focus(); };
  function confirm(data) {
    const date = data.date.split('-').reverse().join('.');
    const msg = [
      'Здравствуйте, Нурислам!',
      'Подскажите, какие машины свободны и сколько будет стоить поездка?',
      events[data.event]+', '+date+(data.time ? ' в '+data.time : ''),
      'Откуда: '+data.from, 'Куда: '+data.to, lineup(data.cars),
      data.comment, data.name+', '+data.phone
    ].filter(Boolean).join('\n');
    find('letter').textContent = msg;
    find('send').href = 'https://wa.me/79285555500?text='+encodeURIComponent(msg);
    find('resultTitle').textContent = 'Текст готов';
    find('resultHint').textContent = 'Проверьте сообщение и отправьте его в WhatsApp. Дату и стоимость согласуйте с Нурисламом в чате.';
    form.hidden = true;
    result.hidden = false;
    booking.setAttribute('aria-labelledby','resultTitle');
    booking.scrollTop = 0;
    find('resultTitle').focus({preventScroll:true});
  }

  form.oninput = e => {
    e.target.setCustomValidity('');
    issue.textContent = '';
  };
  function invalid(name,message) {
    const el = form.elements[name];
    el.setCustomValidity(message);
    el.reportValidity();
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (pending || form.hidden) return;
    const data = Object.fromEntries(new FormData(form));
    for (const k of Object.keys(data)) data[k] = data[k].trim();
    for (const k of ['from','to','name']) if (!data[k]) return invalid(k,'Заполните это поле.');
    if (!/^\+?[0-9 ().\-]+$/.test(data.phone) || !/^\d{10,15}$/.test(data.phone.replace(/\D/g,'')))
      return invalid('phone','Укажите номер телефона из 10–15 цифр.');
    data.comment = reference()+data.comment;
    if (data.comment.length>1000) return invalid('comment','Сократите пожелания на '+(data.comment.length-1000)+' симв.');
    data.cars = {...cars};
    confirm(data);
  };
  find('copy').onclick = async e => {
    const button = e.currentTarget;
    try {
      await navigator.clipboard.writeText(find('letter').textContent);
      button.textContent = 'Текст скопирован';
    } catch {
      const range=document.createRange();
      range.selectNodeContents(find('letter'));
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = document.execCommand?.('copy') ? 'Текст скопирован' : 'Текст выделен';
    }
    clearTimeout(copyTimer);
    copyTimer=setTimeout(()=>button.textContent='Скопировать текст',1800);
  };
  window.trip = {open, edit, pick, get cars(){return {...cars}}, get lineup(){return lineup()}};
  pick(three);
})();
