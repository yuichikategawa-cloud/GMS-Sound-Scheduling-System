import type { SVGProps } from "react";

export default function ChapelIcon({size=16,...props}: SVGProps<SVGSVGElement> & {size?:number}) {
 return <svg {...props} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M4 21h16M6 21V10l6-6 6 6v11M12 1v3M10 2h4M10 21v-6h4v6M11 10h2"/></svg>;
}
