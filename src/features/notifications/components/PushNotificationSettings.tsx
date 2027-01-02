import { Bell } from "lucide-react";
import "./PushNotificationSettings.css";

export default function PushNotificationSettings({enabled,busy,onEnable,onDisable,preferences,onSavePreferences}:{enabled:boolean;busy:boolean;onEnable:()=>void;onDisable:()=>void;preferences:any;onSavePreferences:(next:any)=>void}){
 const configured=!!(import.meta.env.VITE_VAPID_PUBLIC_KEY as string|undefined)?.trim();
 const options=[["new_assignments","New assignments"],["schedule_changes","Schedule changes"],["confirmation_reminders","Confirmation reminders"],["availability_deadlines","Availability reminders"],["request_updates","Swap and replacement updates"]];
 return <section className="push-settings-card"><div className="push-settings-icon"><Bell size={20} strokeWidth={1.75} aria-hidden="true"/></div><div className="push-settings-copy"><b>Device notifications</b><p>Receive alerts on your device.</p>{!configured&&<small>Device notifications are not available yet.</small>}<details className="notification-preferences"><summary>Notification preferences</summary><div className="notification-preference-grid">{options.map(([key,label])=><label key={key}><input type="checkbox" checked={preferences?.[key]!==false} onChange={e=>onSavePreferences({...preferences,[key]:e.target.checked})}/>{label}</label>)}</div></details></div><button className="btn secondary tiny" disabled={busy||(!configured&&!enabled)} onClick={enabled?onDisable:onEnable}>{busy?"Please wait…":enabled?"Disable notifications":"Enable notifications"}</button></section>;
}
