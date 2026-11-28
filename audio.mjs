// Capture one utterance with a short silence tail, then release the microphone.
export async function recordTurn(onStart,signal) {
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
  if(signal.aborted){stream.getTracks().forEach(t=>t.stop());throw new Error('Cancelled');}
  let ctx,recorder,timer;
  try{
    ctx=new AudioContext();
    await ctx.resume();
    const source=ctx.createMediaStreamSource(stream);
    const analyser=ctx.createAnalyser();
    analyser.fftSize=512;
    source.connect(analyser);
    const values=new Float32Array(analyser.fftSize);
    recorder=new MediaRecorder(stream);
    const parts=[];
    let heard=false,lastLoud=0;
    const start=performance.now();
    return await new Promise((resolve,reject)=>{
      const finish=()=>{if(recorder.state==='recording')recorder.stop();};
      signal.addEventListener('abort',finish,{once:true});
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
      recorder.onerror=()=>reject(new Error('Recording failed.'));
      recorder.onstop=()=>{
        signal.removeEventListener('abort',finish);
        if(signal.aborted || !heard){reject(new Error(signal.aborted?'Cancelled':'No speech heard. Start again when ready.'));return;}
        resolve(new Blob(parts,{type:recorder.mimeType}));
      };
      recorder.start();
      onStart();
      timer=setInterval(()=>{
        analyser.getFloatTimeDomainData(values);
        const rms=Math.sqrt(values.reduce((sum,v)=>sum+v*v,0)/values.length);
        const now=performance.now();
        if(rms>0.009){heard=true;lastLoud=now;}
        if((heard&&now-lastLoud>950)||(!heard&&now-start>8000)||now-start>14000)finish();
      },80);
    });
  }finally{
    clearInterval(timer);
    stream.getTracks().forEach(t=>t.stop());
    if(ctx)await ctx.close().catch(()=>{});
  }
}
export async function transcribe(blob,lang,signal){
  const r=await fetch('/api/transcribe?lang='+lang.slice(0,2),{method:'POST',body:blob,signal});
  const result=await r.json();
  if(!r.ok || !result.text)throw new Error(result.error||'No clear speech detected.');
  return result.text;
}
