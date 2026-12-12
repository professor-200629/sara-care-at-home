// opens Talk if needed, says one line, waits for the spoken answer to start, returns the answer (test data only)
window.ask=async(q)=>{ if(!document.querySelector('.talk-mic')) return 'voice screen is not open';
 if(!/Listening/.test(pill())){document.querySelector('.talk-mic').click(); await until(()=>/Listening/.test(pill()),4000)}
 const n=window.__log.length; const t=performance.now(); hear(q); await w(150);
 await until(()=>window.__log.slice(n).some(e=>e[1]==='tts'&&e[2]==='start'),30000);
 const first=Math.round(performance.now()-t); const a=near(); window.SaraNative.stopSpeaking(); await w(500);
 return 'Q: '+q+'\nA ('+first+' ms): '+a+'\n' };
return 'ready'
