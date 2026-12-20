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
    shop: 'https://www.stayingfit.in/shop/',            // "Shop Our Teas" (where the team's share link opens)
    website: 'https://www.stayingfit.in/',              // Website (where the team's share link opens)
    amazon: 'https://amzn.in/d/018tA51K',               // Amazon: Staying Slim Cinnamon
    amazonhelp: 'https://amzn.in/d/0f2YLkOb',           // Amazon: ask about Staying Slim Cinnamon
    amazon2: 'https://amzn.in/d/0fsHOI0q',              // Amazon: Staying Clean Fennel
    amazon2help: 'https://amzn.in/d/0aOoAtbg',          // Amazon: ask about Staying Clean Fennel
    chamomile: 'https://amzn.in/d/0gjXZHxO',            // Amazon: Staying Calm Chamomile
    chamomilehelp: 'https://amzn.in/d/0a16Wjw0',        // Amazon: ask about Staying Calm Chamomile
    // the social pages linked from www.stayingfit.in
    instagram: 'https://www.instagram.com/a_toast_to_health/',
    youtube: 'https://www.youtube.com/@A_toast_to_health',
    linkedin: 'https://www.linkedin.com/in/pushpanjali-khaitan-901a29301/',
    facebook: ''                                        // not asked for yet
  },

  loginDomain: 'stayingfit.app'           // must match login_email() in supabase/setup.sql; don't change
};
