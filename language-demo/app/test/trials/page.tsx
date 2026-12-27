"use client";
import {useRef,useState} from "react";

type TrialResult={person:number;searchSeconds:number;appSeconds:number};
type Phase="searchSeconds"|"appSeconds";

export default function Trials() {
  const [outsiders,record]=useState<(boolean|null)[]>([null,null,null]);
  const [rows,setRows]=useState<Partial<TrialResult>[]>(()=>Array.from({length:5},(_,i)=>({person:i+1})));
  const [running,setRunning]=useState<{person:number;phase:Phase}|null>(null);
  const started=useRef(0);
  function time(person:number,phase:Phase) {
    if(!running) {
      started.current=performance.now();
      setRunning({person,phase});
      return;
    }
    const seconds=Math.max(1,Math.round((performance.now()-started.current)/1000));
    setRows(rows.map(r=>r.person===person?{...r,[phase]:seconds}:r));
    setRunning(null);
  }
  const ready=!running && outsiders.every(v=>v!==null) && rows.every(r=>r.searchSeconds && r.appSeconds);
  return <main lang="en" style={{maxWidth:750}}>
    <h1>Usability trials</h1>
    <p>Ask for consent first. Use the same question and success criteria for each attempt. Keep this tab open. No names or recordings are collected.</p>
    <h2>Independent attempts</h2>
    <p>Can the participant find the earlier scholarship deadline and show its source without help?</p>
    {outsiders.map((value,i)=><label className="row" key={i}>Participant {i+1}
      <select value={value===null?"":String(value)} onChange={e=>record(outsiders.map((v,j)=>j!==i?v:e.target.value===""?null:e.target.value==="true"))}>
        <option value="">Pending</option><option value="true">Completed</option><option value="false">Needed help</option>
      </select></label>)}
    <h2>Timed comparison</h2>
    <p>Find the Kerala income certificate processing time and show the source. Start with a search engine, then use Marga. Stop each timer when the participant shows the answer and evidence.</p>
    {rows.map(row=><div className="row" key={row.person}>Participant {row.person}
      {(["searchSeconds","appSeconds"] as const).map(phase=>{
        const active=running?.person===row.person && running?.phase===phase;
        return <button key={phase} disabled={!!running&&!active || phase==="appSeconds"&&!row.searchSeconds}
          onClick={()=>time(row.person!,phase)}>{active?"Stop":row[phase]?"Repeat":"Start"} {phase==="appSeconds"?"Marga":"search"} {row[phase]?row[phase]+" s":""}</button>;
      })}
    </div>)}
    {ready && <a download="trials.json" href={"data:application/json;charset=utf-8,"+encodeURIComponent(JSON.stringify({outsiders,trials:rows},null,2))}>Download anonymous results</a>}
  </main>;
}
