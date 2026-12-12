window.w=ms=>new Promise(r=>setTimeout(r,ms));
window.hear=t=>window.saraNativeEvent({type:'stt',state:'final',text:t});
window.pill=()=>document.querySelector('.talk-state')?.innerText??'';
window.near=()=>document.querySelector('.talk-answer')?.innerText??'';
window.until=async(f,ms)=>{const t=performance.now();while(performance.now()-t<ms){if(f())return Math.round(performance.now()-t);await w(50)}return 'timeout'};
return 'ok'
