export const stories=[
  ['A quiet day','He takes the annual census.','idle'],
  ['Gone fishing','He invites a fish to lunch.','fish'],
  ['Coconut lunch','Lunch is more complicated than expected.','coconut'],
  ['Morning exercise','He enters the island marathon.','run'],
  ['A distant ship','He signals the passing traffic.','wave'],
  ['A magnificent invention','He has invented a new kind of chair.','build'],
  ['The raft','He inspects the passenger deck.','raft'],
  ['Rain dance','A small request for rain.','dance'],
  ['Afternoon nap','He puts his feet up.','sleep'],
  ['Departure','He pushes off.','depart'],
  ['Something in the water','Something stirs beneath the surface.','alarm'],
  ['Still here','The tide brings another day.','idle']
];

export function legacyIndex(id){
  return stories.findIndex((story,i)=>id==='episode-'+i);
}
