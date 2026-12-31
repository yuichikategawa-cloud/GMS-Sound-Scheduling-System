import { SlidersHorizontal, Headphones, Users } from "lucide-react";

export default function ServingRoleIcon({role}:{role?:string}){
 const Icon=role==="FOH"?SlidersHorizontal:role==="Monitor"?Headphones:role==="Assistant"?Users:null;
 return Icon?<Icon className="serving-role-icon" size={16} strokeWidth={1.75} aria-hidden="true"/>:null;
}

