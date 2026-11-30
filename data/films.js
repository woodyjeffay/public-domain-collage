// Films released 1928–1930, held by the Internet Archive. Clips play muted, from a random point.
// `length` is the running time in seconds, so a clip can start anywhere without loading metadata first.
const ia = (id, file) => `https://archive.org/download/${id}/${encodeURIComponent(file)}`;

export const FILMS = [
  { title: "Steamboat Willie", author: "Walt Disney and Ub Iwerks", year: 1928, length: 440,
    src: ia("steamboat-willie_1928", "steamboat-willie_1928.ia.mp4"), link: "https://archive.org/details/steamboat-willie_1928" },
  { title: "Plane Crazy", author: "Walt Disney and Ub Iwerks", year: 1929, length: 350,
    src: ia("PlaneCrazy_201511", "Plane Crazy.mp4"), link: "https://archive.org/details/PlaneCrazy_201511" },
  { title: "The Barn Dance", author: "Walt Disney", year: 1929, length: 405,
    src: ia("TheBarnDance", "The Barn Dance.mp4"), link: "https://archive.org/details/TheBarnDance" },
  { title: "Man with a Movie Camera", author: "Dziga Vertov", year: 1929, length: 3950,
    src: ia("ChelovekskinoapparatomManWithAMovieCamera", "Chelovek_s_kino-apparatom_512kb.mp4"), link: "https://archive.org/details/ChelovekskinoapparatomManWithAMovieCamera" },
  { title: "Steamboat Bill, Jr.", author: "Buster Keaton", year: 1928, length: 4100,
    src: ia("SteamboatBillJr", "Steamboat_Bill.Jr_512kb.mp4"), link: "https://archive.org/details/SteamboatBillJr" },
  { title: "Fiddlesticks", author: "Ub Iwerks", year: 1930, length: 360,
    src: ia("FLIP_FROG-FIDDLESTICKS", "FLIP_FROG-FIDDLESTICKS_256k_512kb.mp4"), link: "https://archive.org/details/FLIP_FROG-FIDDLESTICKS" },
  { title: "Felix the Cat in April Maze", author: "Otto Messmer", year: 1930, length: 570,
    src: ia("Felix_AprilMaze_NoAudio", "Felix_AprilMaze_NoAudio_512kb.mp4"), link: "https://archive.org/details/Felix_AprilMaze_NoAudio" },
  { title: "The Fall of the House of Usher", author: "James Sibley Watson and Melville Webber", year: 1928, length: 760,
    src: ia("Fall_of_the_House_of_Usher_1928_Watson", "Fall_of_the_House_of_Usher_512kb.mp4"), link: "https://archive.org/details/Fall_of_the_House_of_Usher_1928_Watson" },
  { title: "Danger Lights", author: "George B. Seitz", year: 1930, length: 3280,
    src: ia("danger_lights", "danger_lights_512kb.mp4"), link: "https://archive.org/details/danger_lights" },
  { title: "Abraham Lincoln", author: "D. W. Griffith", year: 1930, length: 5070,
    src: ia("abraham_lincoln", "abraham_lincoln_512kb.mp4"), link: "https://archive.org/details/abraham_lincoln" },
];
