export const stories=[
  ['A quiet day','He surveys his kingdom of sand.','idle','A kingdom of one.'],
  ['Gone fishing','Patience is an admirable quality.','fish','The fish have other plans.'],
  ['Coconut lunch','Lunch is more complicated than expected.','coconut','Lunch fights back.'],
  ['Morning exercise','One lap is a considerable expedition.','run','Around the world in eight seconds.'],
  ['A distant ship','He waves with unreasonable confidence.','wave','Perhaps they saw him.'],
  ['A magnificent invention','The castaway works on a glorious plan.','build','Progress is relative.'],
  ['The raft','Four logs and a limitless imagination.','raft','Nothing can possibly go wrong.'],
  ['Rain dance','The weather does not cooperate.','dance','The clouds seem unimpressed.'],
  ['Afternoon nap','There is time to dream.','sleep','He dreams of dry socks.'],
  ['Departure','The greatest journey begins.','depart','It ends slightly sooner.'],
  ['Something in the water','Perhaps swimming is a bad idea.','alarm','There are other options.'],
  ['Still here','The tide brings another day.','idle','There is always tomorrow.']
];

export function legacyIndex(id){
  return stories.findIndex((story,i)=>id==='episode-'+i);
}
