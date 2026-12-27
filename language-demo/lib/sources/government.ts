import {createSources} from "./index";
import records from "./government.json";

type Service = "licence_renewal" | "income_certificate";

// Evidence for the source viewer, separate from the planner's eligibility rules.
// Keep comparison-only sources and sample references outside the lookup.
export function governmentSources(service:Service, place:"IN"|"IN-KL") {
  const rules = records.filter(r=>r.service===service && (r.place==="IN" || r.place===place))
    .map(r=>{
      if (r.status!=="in_force" && r.status!=="sources_differ") throw Error("Invalid status "+r.id);
      return {...r,status:r.status as "in_force"|"sources_differ"};
    });
  const states = rules.filter(r=>r.status==="sources_differ" || r.id==="gov-licence-fee")
    .map(r=>({rule:r.id+"@"+r.version,lastChecked:r.lastChecked,beingChecked:false,confirmWithOffice:true}));
  return {records:rules,...createSources(rules,states)};
}
