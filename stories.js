'use strict';
(() => {
  const dialog = document.querySelector('#stories');
  const get = id => dialog.querySelector('#'+id);
  const album = get('storyAlbum'), prints = get('storyPrints'), film = get('storyFilm');
  const media = get('storyMedia'), page = get('storyAbout'), playback = get('playStory');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const byId = id => frames.find(frame => frame.id === id);
  const collection = ['03','02','31','leather','05','79','60','26','arch','59','75','63','66','23','19','37','47','17','32','55','25','52','29','80'].map(byId);
  const photographs = {
    rolls: ['60','leather','31','arch','23','75','32','63','25','66','52','59','29','17'],
    maybach: ['79','02'],
    w222: ['37','79','55'],
    w221: ['55','37','02'],
    w223: ['79','55','02'],
    vclass: ['79','80','26','02']
  };
  const notes = {
    w221: 'Здесь собраны выезды с Mercedes-Benz. Отдельного снимка W221 в подборке пока нет.',
    w223: 'W223 указан в составе выезда на девяти автомобилях. Здесь показан кортеж, отдельного снимка W223 пока нет.',
    vclass: 'В публикации о девяти автомобилях упомянут V-Класс. На обложке виден Maybach. Отдельного снимка V-Класса в подборке нет.'
  };
  const copy = {
    '03':'У Нарын-Калы один Rolls-Royce виден из салона другого, между открытыми дверями.',
    '02':'По улицам Махачкалы идут три машины. Впереди Rolls-Royce, по сторонам два Maybach.',
    '31':'На капоте отражается вечернее небо. Обе задние двери открыты, издалека видна оранжевая кожа.',
    leather:'У арки в Дербенте камера заглядывает на заднее сиденье Rolls-Royce.',
    '05':'Сначала в кадр попадает стабилизатор. Потом видно, как оператор обходит машины у ворот.',
    '79':'На обложке виден только Maybach. Вместе с ним в кортеже четыре Rolls-Royce, два W222, один W223 и V-Класс.',
    '60':'Ровные полосы света на капоте и красная обивка двух распахнутых дверей.',
    '26':'Три машины выстроились во дворе. Сверху хорошо видно, сколько места занимает каждая.',
    '59':'В вечернем свете из темноты выступает яркая обивка водительского кресла.',
    arch:'У ворот Нарын-Калы сняли два Rolls-Royce. В этом кадре видно колесо на брусчатке.',
    '75':'В одном кадре видны тонкая линия хрома на капоте, фара и переднее колесо.',
    '63':'Чёрно-белый снимок на улице. На капоте отражаются ветви деревьев.',
    '66':'Крупный план фигурки на капоте. Вокруг неё отражается свет с потолка.',
    '23':'У одного из двух Rolls-Royce открыта дверь. В просвете видна красная кожа.',
    '19':'Автомобили стоят в тени деревьев. Блики от листвы ложатся на капоты.',
    '37':'Белый Mercedes-Benz с хромированной решёткой радиатора снят прямо с дороги.',
    '47':'Два Rolls-Royce в соседних рядах. На одной машине решётка светлая, на другой тёмная.',
    '17':'Белые цветы обрамляют капот с двух сторон. В центре остаётся открытая решётка.',
    '32':'С этого ракурса хорошо виден переход от линии крыши к заднему крылу.',
    '55':'Под светом навеса на тёмном кузове особенно чётко видны хромированные детали.',
    '25':'У подножия лестницы стоит Rolls-Royce с открытой задней дверью.',
    '52':'Вид со стороны водительского места. В тени стёкол едва различима красная обивка.',
    '29':'Перед входом в здание рядом стоят два Rolls-Royce. Сверху падает ровный свет.',
    '80':'Машины собираются на открытой площадке перед зданием.'
  };
  let selection, sequence=collection, video, printed, previous, origin, fromAlbum, openedFromProfile;
  function present(panel, heading) {
    for (const part of [album,film,page]) part.hidden = part !== panel;
    dialog.setAttribute('aria-labelledby',heading.id);
    if (!dialog.open) dialog.showModal();
    heading.focus({preventScroll:true});
  }
  function init() {
    if(!dialog.open) origin = document.activeElement;
    fromAlbum = openedFromProfile = false;
    sequence = collection;
    printed = null;
    previous = null;
    album.scrollTop = page.scrollTop = 0;
    interrupt();
  }
  function interrupt() {
    if(video) {
      video.pause();
      video.onplaying = video.onpause = video.onended = video.onerror = null;
      video = null;
    }
    media.replaceChildren();
    playback.hidden = true;
  }
  function finish(frame) {
    if(!dialog.open) return;
    interrupt();
    dialog.close();
    if (origin?.isConnected) origin.focus({preventScroll:true});
    window.dispatchEvent(new CustomEvent('storiesclosed',{detail:{order:!!frame}}));
    if(frame) window.trip.open(frame);
  }
  function dismiss() {
    if(!film.hidden && openedFromProfile) {
      openedFromProfile = false;
      interrupt();
      present(page,get('storyName'));
      get('watchBehind').focus({preventScroll:true});
    } else if(!film.hidden && fromAlbum) {
      list();
    } else finish();
  }
  function thumbnail(img,frame) {
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    img.style.objectPosition = frame.pos;
    img.sizes = '(max-width:660px) 42vw, (max-width:920px) 28vw, 21vw';
    img.srcset = [200,320,448].map(w=>'media/small/'+frame.id+'-'+w+'.webp '+w+'w').join(', ');
    img.src = frame.url;
  }
  function list(type) {
    interrupt();
    openedFromProfile = false;
    if(printed !== sequence) {
      get('albumTitle').textContent = sequence === collection ? 'Выезды' : 'Фотографии';
      get('albumMore').hidden = sequence === collection;
      get('albumNote').hidden = !notes[type];
      get('albumNote').textContent = notes[type] || '';
      const batch = document.createDocumentFragment();
      for (const frame of sequence) {
        const print = document.createElement('button');
        print.type='button';
        print.dataset.frame=frame.id;
        print.innerHTML='<span class="imprint"><img></span><span class="print-credit"><span></span></span>';
        const img=print.querySelector('img');
        thumbnail(img,frame);
        print.querySelector('.print-credit span').textContent=frame.title;
        if(frame.film) {
          const small = document.createElement('small');
          small.textContent = 'Фильм';
          print.querySelector('.print-credit').append(small);
        }
        print.onclick = () => {
          previous = print;
          fromAlbum = true;
          const rect=img.getBoundingClientRect();
          view(frame);
          expand(rect);
        };
        batch.append(print);
      }
      prints.replaceChildren(batch);
      printed=sequence;
      previous=null;
    }
    present(album,get('albumTitle'));
    if(previous?.isConnected) previous.focus({preventScroll:true});
    else album.scrollTop=0;
  }
  function expand(rect) {
    if(reduced.matches || !media.animate || !rect.width) return;
    const thumb = media.firstElementChild;
    const cx = rect.left + rect.width / 2 - media.clientWidth / 2;
    const cy = rect.top + rect.height / 2 - media.clientHeight / 2;
    const factor = rect.height / media.clientHeight;
    thumb.animate([{transform:'translate('+cx+'px,'+cy+'px) scale('+factor+')'},{transform:'none'}],
      {duration:430,easing:'cubic-bezier(.19,.68,.23,1)'});
  }
  function showPhoto(frame) {
    const image = new Image();
    image.alt=frame.alt;
    image.draggable=false;
    image.src=frame.url;
    media.replaceChildren(image);
    media.classList.remove('film');
  }
  function toggle() {
    if(!video) return;
    if(video.paused) {
      if(video.ended) video.currentTime=0;
      video.play().catch(() => {if(video?.paused) playback.textContent='Смотреть'});
    } else video.pause();
  }
  function view(frame,position=0,transitionVideo) {
    interrupt();
    selection=frame;
    get('storyHeading').textContent=frame.title;
    get('storyText').textContent=copy[frame.id] || frame.alt;
    get('allStories').textContent=sequence===collection?'Выезды':'Фотографии';
    get('storyOriginal').href=frame.link;
    present(film,get('storyHeading'));
    if(!frame.film) return showPhoto(frame);
    const clip=video=transitionVideo instanceof HTMLVideoElement ? transitionVideo : document.createElement('video');
    clip.hidden=false;
    clip.removeAttribute('id');
    clip.removeAttribute('style');
    clip.removeAttribute('class');
    clip.removeAttribute('aria-hidden');
    clip.controls=false;
    clip.muted=true;
    clip.defaultMuted=true;
    clip.playsInline=true;
    clip.loop=false;
    clip.autoplay=!reduced.matches;
    clip.poster=frame.url;
    clip.setAttribute('aria-label',frame.alt);
    clip.setAttribute('webkit-playsinline','');
    media.replaceChildren(clip);
    media.classList.add('film');
    playback.hidden=false;
    playback.textContent='Смотреть';
    clip.onplaying=()=>playback.textContent='Пауза';
    clip.onpause=()=>playback.textContent=clip.currentTime>0?'Продолжить':'Смотреть';
    clip.onended=()=>playback.textContent='Сначала';
    clip.onerror=()=>{
      if(clip!==video) return;
      interrupt();
      showPhoto(frame);
      get('storyText').textContent='Видео можно посмотреть в оригинальной публикации.';
    };
    if(!clip.getAttribute('src')) clip.src='media/video'+frame.film+'.mp4';
    if(position>0 && Math.abs(position-clip.currentTime)>.09) clip.currentTime=position;
    if(reduced.matches) clip.pause();
    else clip.play().then(()=>{if(clip===video && !clip.paused) playback.textContent='Пауза'}).catch(()=>{});
  }
  function advance(step) {
    if(film.hidden) return;
    const next = sequence.indexOf(selection)+step;
    view(sequence[(next+sequence.length)%sequence.length]);
    if(!reduced.matches && media.animate) media.animate(
      [{opacity:.44,transform:'translateX('+step*18+'px)'},{opacity:1,transform:'none'}],
      {duration:250,easing:'ease-out'});
  }
  function about() {
    init();
    const image=get('storyDriver');
    if(!image.hasAttribute('src')) image.src=byId('59').url;
    present(page,get('storyName'));
    page.scrollTop=0;
  }
  get('allStories').onclick=()=>list();
  get('albumMore').onclick=()=>{sequence=collection;list()};
  get('watchBehind').onclick=()=>{openedFromProfile=true;view(byId('05'))};
  get('likeThis').onclick=()=>finish(selection);
  for(const button of dialog.querySelectorAll('[data-court]')) button.onclick=()=>finish();
  playback.onclick=toggle;
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();return}
    if(film.hidden || e.altKey || e.metaKey || e.ctrlKey) return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();e.stopPropagation();
      advance(e.key==='ArrowRight'?1:-1);
    } else if(e.key===' ' && e.target===get('storyHeading')){
      e.preventDefault();toggle();
    }
  });
  let start;
  media.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    media.setPointerCapture(e.pointerId);
    start={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  media.onpointerup=e=>{
    if(!start || e.pointerId!==start.id) return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    start=null;
    if(Math.abs(dx)>45 && Math.abs(dx)>1.25*Math.abs(dy)) advance(dx<0?1:-1);
    else if(Math.hypot(dx,dy)<12) toggle();
  };
  media.onpointercancel=()=>{start=null};
  document.addEventListener('visibilitychange',()=>{if(document.hidden) video?.pause()});
  window.stories={
    trips(time=0,transitionVideo){init();view(byId('03'),time,transitionVideo)},
    about,
    photos(type){init();sequence=photographs[type]?.map(byId) || collection;list(type)}
  };
})();
