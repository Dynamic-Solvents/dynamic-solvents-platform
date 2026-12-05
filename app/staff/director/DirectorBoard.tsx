import Link from "next/link";
import { Block,DetailPanel,NavStrip,StateBlock,StatusPill } from "../../ds";
import { directorBoard,directorLane,type Candidate,type DirectorItem } from "../../../lib/operations/director";
import { ReassignForm,type ReassignAction } from "./ReassignForm";

const timestamp=new Intl.DateTimeFormat("en-ZA",{timeZone:"Africa/Johannesburg",dateStyle:"medium",timeStyle:"short"});
const time=(x:string|null)=>x?`${timestamp.format(new Date(x))} SAST`:"Not recorded";
const status=(item:DirectorItem)=>directorLane(item)==="Duty director"?"critical":directorLane(item)==="No owner"||directorLane(item)==="Backup"?"high":"expected";
const key=(item:DirectorItem)=>`${item.kind}:${item.id}`;

export function DirectorBoard({items,focus,staff=[],action,page=1,more=false}:{
  items:readonly DirectorItem[];focus?:string;staff?:readonly Candidate[];action?:ReassignAction;page?:number;more?:boolean;
}){
  const {lanes,ranked,load}=directorBoard(items);
  const current=ranked.find(i=>key(i)===focus)??ranked[0];
  const href=(item:DirectorItem)=>`/staff/director?page=${page}&item=${encodeURIComponent(key(item))}`;
  return <div className="sw-board dv-board">
    <NavStrip eyebrow={action?"Director workspace":"Admin · Read only"} title="Director overview" counts={[
      {label:"Open items on page",value:items.length},{label:"Duty director",value:lanes["Duty director"].length,tone:"critical"},
      {label:"No owner",value:lanes["No owner"].length,tone:"high"},
    ]}/>
    {(page>1||more)&&<nav className="sw-page-nav" aria-label="Director queue pages">
      {page>1&&<Link className="sw-text-link" href={`?page=${page-1}`}>Previous page</Link>}<span>Page {page}</span>
      {more&&<Link className="sw-text-link" href={`?page=${page+1}`}>Next page</Link>}
    </nav>}
    <div className="dv-summary">
      <Block title="Escalation ladder"><p>Recorded levels. Work without both assignees does not escalate.</p>
        <div className="dv-ladder">{(Object.keys(lanes) as (keyof typeof lanes)[]).map(name=><section key={name} data-lane={name} aria-label={name}>
          <h3>{name} <span>{lanes[name].length}</span></h3>
          {lanes[name].length?<ul>{lanes[name].map(item=><li key={key(item)}>
            <Link href={href(item)} aria-current={key(item)=== (current&&key(current))?"true":undefined}>{item.title}</Link>
          </li>)}</ul>:<p>None on this page</p>}
        </section>)}</div>
      </Block>
      <Block title="Who is carrying what"><ul className="dv-load">{load.map(person=><li key={person.id}>
        <b>{person.name}</b><span>{person.owner} owner · {person.backup} backup</span>
      </li>)}</ul>{!load.length&&<p>No assigned work on this page.</p>}</Block>
    </div>
    <div className="sw-split">
      <Block title="Needs a director · ranked by risk"><ul className="dv-ranked">{ranked.map(item=><li key={key(item)}>
        <Link href={href(item)} aria-current={current&&key(item)===key(current)?"true":undefined}><span><strong>{item.title}</strong>
          <small>{item.owner??"Owner missing"} · {item.backup??"Backup missing"}</small></span>
          <StatusPill status={status(item)} detail={directorLane(item)}/></Link>
      </li>)}</ul>{!ranked.length&&<StateBlock state="empty" title="No open work" description="Unassigned and escalated work will appear here."/>}</Block>
      {current&&<DetailPanel title={current.title} reference={current.kind==="alert"?"Operational alert":"Enquiry"}
        status={{status:status(current),detail:directorLane(current)}}>
        <dl className="sw-facts">
          <div><dt>Owner</dt><dd>{current.owner??"Unassigned"}</dd></div>
          <div><dt>Backup</dt><dd>{current.backup??"Unassigned"}</dd></div>
          <div><dt>Owner step</dt><dd>{time(current.owner_due_at)}</dd></div>
          <div><dt>Backup step</dt><dd>{time(current.backup_due_at)}</dd></div>
          <div><dt>Duty director step</dt><dd>{time(current.director_due_at)}</dd></div>
          <div><dt>Next stored timer</dt><dd>{directorLane(current)==="No owner"?"Paused until assigned":time(current.next_due_at)}</dd></div>
        </dl>
        <p>Sending an email does not mark the work as acknowledged.</p>
        {action&&<ReassignForm key={key(current)} item={current} staff={staff} action={action}/>}
      </DetailPanel>}
    </div>
  </div>;
}
