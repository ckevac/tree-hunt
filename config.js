/* =========================================================
   The Great Tree Hunt — settings
   ---------------------------------------------------------
   API_URL: paste your Google Apps Script web app URL here
   (it ends in /exec). Leave it empty to run in DEMO MODE,
   where everything is saved only on this device.
   ========================================================= */
window.HUNT_SETTINGS = {
  API_URL: "https://script.google.com/macros/s/AKfycbz_GeCAgKnUP9BUDKepEog-rMr6msHhQDfGIkrhLj7MWdexbo0956GWxqeMp9TFZ15-/exec",
  SEASON: "2026"
};

/* Default content. Once the backend is connected, the owners
   change all of this from the Admin panel instead. */
window.HUNT_DEFAULTS = {
  farmName: "Spademan Tree Farm",
  huntName: "The Great Tree Hunt",
  reward: "a candy cane",
  rewardNote: "Show this certificate at the checkout",
  finishAt: 6,
  logo: "",
  goldenCode: "golden-pinecone",
  challenges: [
    { id: "pinecone", emoji: "🌰", title: "Pinecone Detective", clue: "Find a pinecone and make it pose like a movie star.", badge: "Pinecone Detective", trails: ["little", "trail", "expert"] },
    { id: "taller", emoji: "📏", title: "Taller Than the Tallest", clue: "Find a tree taller than the tallest person in your crew. Stand beside it!", badge: "Sky Scraper", trails: ["trail", "expert"] },
    { id: "tiny", emoji: "🌱", title: "Tiny Tree Friend", clue: "Find the tiniest tree you can and give it a name.", badge: "Tiny Tree Friend", trails: ["little", "trail", "expert"] },
    { id: "fire", emoji: "🔥", title: "Warm Hands Club", clue: "Take a crew photo warming your hands by the open fire.", badge: "Toasty Toes", trails: ["little", "trail", "expert"] },
    { id: "lumberjack", emoji: "🪚", title: "Lumberjack Pose", clue: "Show your strongest lumberjack pose with the hand saw. Safety first!", badge: "Mighty Lumberjack", trails: ["trail", "expert"] },
    { id: "hug", emoji: "🤗", title: "Tree Hug", clue: "Give a tree a big hug. Pick a soft one, not a prickly one!", badge: "Tree Hugger", trails: ["little", "trail", "expert"] },
    { id: "hide", emoji: "🙈", title: "Hide and Seek", clue: "Someone hides behind a tree. Snap a photo. Can anyone spot their boots?", badge: "Sneaky Elf", trails: ["trail", "expert"] },
    { id: "red", emoji: "🧣", title: "Something Red", clue: "Find something red in the field. Mittens and hats count!", badge: "Colour Spotter", trails: ["little", "trail", "expert"] },
    { id: "glamour", emoji: "🌲", title: "Glamour Shot", clue: "Take a portrait of the tree you picked before it comes home with you.", badge: "The One!", trails: ["little", "trail", "expert"] },
    { id: "burrito", emoji: "🌯", title: "Tree Burrito", clue: "Catch your tree getting wrapped up in the baler.", badge: "All Wrapped Up", trails: ["trail", "expert"] },
    { id: "carol", emoji: "🎶", title: "Carol Crew", clue: "Sing a Christmas carol together and snap the crew mid-song.", badge: "Jingle Singers", trails: ["trail", "expert"] },
    { id: "pup", emoji: "🐶", title: "Paw Patrol", clue: "A photo with your leashed pup. No dog? Do your best puppy pose!", badge: "Good Pup", trails: ["trail", "expert"] },
    { id: "balsam", emoji: "👃", title: "Sniff the Balsam Fir", clue: "Find a Balsam Fir and give the needles a gentle rub and sniff.", badge: "Super Sniffer", fact: "Balsam Fir is the tree that smells most like Christmas. Its flat, soft needles have a white stripe underneath.", trails: ["expert"] },
    { id: "bluespruce", emoji: "💙", title: "Spot the Blue Spruce", clue: "Find a Blue Spruce. Does it really look blue?", badge: "Blue Spotter", fact: "Blue Spruce needles have a waxy coating that makes them look silvery blue. They are stiff and pointy, so look, don't squeeze!", trails: ["expert"] },
    { id: "whitepine", emoji: "🖐️", title: "Count the White Pine", clue: "Find a White Pine and count the needles in one bundle.", badge: "Needle Counter", fact: "White Pine needles grow in bundles of five, one for each letter in W-H-I-T-E. They are long and very soft.", trails: ["expert"] },
    { id: "fraser", emoji: "✨", title: "Find the Fraser Fir", clue: "Find a Fraser Fir and peek under a branch.", badge: "Fir Finder", fact: "Fraser Fir needles are dark green on top and silvery underneath. Its branches are strong enough for heavy ornaments.", trails: ["expert"] },
    { id: "whitespruce", emoji: "❄️", title: "Spot the White Spruce", clue: "Find a White Spruce and roll a needle between your fingers.", badge: "Spruce Scout", fact: "Spruce needles are square, so they roll easily between your fingers. Fir needles are flat and won't roll.", trails: ["expert"] }
  ],
  landmarks: [
    { id: "lm-sleigh", emoji: "🛷", name: "The Big Red Sleigh", clue: "Climb aboard Santa's big red sleigh for a crew photo.", badge: "Sleigh Rider", active: true, sample: true },
    { id: "lm-reindeer", emoji: "🦌", name: "Rudy the Wooden Reindeer", clue: "Find Rudy and copy his pose.", badge: "Reindeer Twin", active: true, sample: true },
    { id: "lm-wagon", emoji: "🛞", name: "The Old Wagon Wheel", clue: "Find the old wagon wheel and peek through the spokes.", badge: "Wheel Spotter", active: true, sample: true },
    { id: "lm-mailbox", emoji: "📮", name: "The North Pole Mailbox", clue: "Find the North Pole mailbox and pretend to post your wish list.", badge: "Letter to Santa", active: true, sample: true }
  ]
};
