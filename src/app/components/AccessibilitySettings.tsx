import { useEffect, useRef, useState } from "react";
import "./AccessibilitySettings.css";
const defaults={large:false,contrast:false,motion:false};
type Preferences=typeof defaults;
const key="gms-accessibility-v1";
function readPreferences():Preferences {
 try { const v=JSON.parse(localStorage.getItem(key)??"null"); return {large:v?.large===true,contrast:v?.contrast===true,motion:v?.motion===true}; } catch {return defaults;}
}
export default function AccessibilitySettings({open,onClose}:{open:boolean;onClose:()=>void}) {
 const [prefs,setPrefs]=useState(readPreferences);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const root=document.documentElement;root.dataset.largeText=String(prefs.large);root.dataset.enhancedContrast=String(prefs.contrast);root.dataset.reduceMotion=String(prefs.motion);try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}},[prefs]);
 useEffect(()=>{const el=dialog.current;if(open&&!el?.open)el?.showModal();else if(!open&&el?.open)el.close();},[open]);
 return <dialog ref={dialog} className="accessibility-settings" aria-labelledby="accessibility-title" onCancel={event=>{event.preventDefault();onClose();}} onClose={onClose}>
 <h2 id="accessibility-title">Display preferences</h2><p>Preferences apply to this device.</p>
 {([{id:"large",label:"Larger text",description:"Increase shared interface text sizes."},{id:"contrast",label:"Enhanced contrast",description:"Strengthen text and control boundaries."},{id:"motion",label:"Reduce motion",description:"Minimize nonessential animation."}] as const).map(item=><label className="accessibility-option" key={item.id}><span><strong>{item.label}</strong><small>{item.description}</small></span><input type="checkbox" checked={prefs[item.id]} onChange={e=>setPrefs(p=>({...p,[item.id]:e.target.checked}))}/></label>)}
 <div className="accessibility-actions"><button type="button" className="btn secondary" onClick={()=>setPrefs(defaults)}>Reset preferences</button><button type="button" className="btn" onClick={onClose}>Done</button></div></dialog>;
}
