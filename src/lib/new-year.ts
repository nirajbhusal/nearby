import { ktmDay } from "@/lib/nepal/format";

export const NYE_START = "2027-01-01";
export const NYE_END = "2027-01-07";
export const NYE_DAY_KEY = "nearby-nye-day";

/** True from 1 January through 7 January 2027 in Nepal time. */
export function newYearOpen(date = new Date()): boolean {
  const day = ktmDay(date);
  return day >= NYE_START && day <= NYE_END;
}

/** Runs in <head> before first paint. Keep in sync with newYearOpen. */
export const newYearBoot = `(function(){
try{
  var day=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kathmandu",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  if(day>="2027-01-01"&&day<="2027-01-07")document.documentElement.dataset.nye="on";
}catch(e){}
})();`;
