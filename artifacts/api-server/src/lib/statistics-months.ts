/** Six mois civils UTC, mois courant inclus. Les bornes sont [start, end). */
export function recentUtcMonths(now: Date) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()-5, 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()+1, 1));
  const months = Array.from({length:6},(_,index)=>new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+index,1)).toISOString().slice(0,7));
  return {start,end,months};
}
export function fillSubmissionMonths(months:string[],rows:{month:string;count:number}[]) {
  const byMonth=new Map(rows.map(row=>[row.month,row.count]));
  return months.map(month=>({month,count:byMonth.get(month)??0}));
}
