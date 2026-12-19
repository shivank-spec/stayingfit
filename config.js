// Stayingfit settings. Fill in the two Supabase values from
// Supabase → Project Settings → API Keys (see README, step 4).
// The publishable (anon) key is safe to put on the web: the database rules
// decide what each login can see. NEVER put the secret / service_role key here.
window.STAYINGFIT_CONFIG = {
  supabaseUrl: 'https://lxwhanyqdjjpndifvffz.supabase.co',
  supabaseAnonKey: 'sb_publishable_gEUOmg6iMDQmj6NB9MfpsQ_YJzmcUU3',

  coachName: 'Pushpanjali',               // shown to clients ("Chat with Pushpanjali")
  coachFullName: 'Pushpanjali Khaitan',   // shown on the sign-in screen
  appUrl: '',                             // the link put in login messages; leave blank to use this site's address
  // links shown to clients on the home screen. Leave one blank to hide it.
  // Example: shop: 'https://example.com/shop'
  links: {
    shop: 'https://share.google/q7Zn9xmcF3QdmHhCG',     // "Shop Our Teas" (from the team's group)
    website: 'https://share.google/pFrgKQOdJuppEk1Mt',  // Website (from the team's group)
    amazon: 'https://amzn.in/d/018tA51K',               // Amazon listing, Staying Slim Cinnamon Green Tea
    amazon2: 'https://amzn.in/d/0fsHOI0q',              // Amazon: shop on Amazon (new link from the team)
    amazon2help: 'https://amzn.in/d/0aOoAtbg',          // Amazon: product questions, ask Alexa (new link from the team)
    chamomile: 'https://amzn.in/d/0gjXZHxO',            // Amazon: Staying Calm Chamomile shop
    chamomilehelp: 'https://amzn.in/d/0a16Wjw0',        // Amazon: Chamomile product questions
    instagram: '', facebook: '', youtube: ''            // not posted in the group yet
  },

  loginDomain: 'stayingfit.app'           // must match login_email() in supabase/setup.sql; don't change
};
