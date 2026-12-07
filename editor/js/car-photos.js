// Photos are keyed by model so tuned and sponsor builds share its reference photo.
(() => {
  const models = [
  [
    "350z",
    "350z"
  ],
  [
    "gto",
    "gto"
  ],
  [
    "mustang",
    "mustang"
  ],
  [
    "escalade",
    "escalade"
  ],
  [
    "hummer",
    "h2"
  ],
  [
    "eclipse",
    "eclipse"
  ],
  [
    "is300",
    "is300"
  ],
  [
    "is 300",
    "is300"
  ],
  [
    "g35",
    "g35"
  ],
  [
    "skyline",
    "skyline"
  ],
  [
    "celica",
    "celica"
  ],
  [
    "audi tt",
    "tt"
  ],
  [
    "3000gt",
    "3000gt"
  ],
  [
    "rx-8",
    "rx8"
  ],
  [
    "rx8",
    "rx8"
  ],
  [
    "lancer",
    "evo"
  ],
  [
    "evolution viii",
    "evo"
  ],
  [
    "rx-7",
    "rx7"
  ],
  [
    "rx7",
    "rx7"
  ],
  [
    "corolla",
    "corolla"
  ],
  [
    "ae86",
    "corolla"
  ],
  [
    "audi a3",
    "a3"
  ],
  [
    "rsx",
    "rsx"
  ],
  [
    "navigator",
    "navigator"
  ],
  [
    "240sx",
    "240sx"
  ],
  [
    "sentra",
    "sentra"
  ],
  [
    "supra",
    "supra"
  ],
  [
    "mx-5",
    "mx5"
  ],
  [
    "miata",
    "mx5"
  ],
  [
    "wrx",
    "wrx"
  ],
  [
    "sti",
    "wrx"
  ],
  [
    "tiburon",
    "tiburon"
  ],
  [
    "focus",
    "focus"
  ],
  [
    "golf",
    "golf"
  ],
  [
    "206",
    "206"
  ],
  [
    "106",
    "106"
  ],
  [
    "corsa",
    "corsa"
  ],
  [
    "civic",
    "civic"
  ],
  [
    "s2000",
    "s2000"
  ],
  [
    "integra",
    "integra"
  ],
  [
    "2.5 rs",
    "impreza"
  ],
  [
    "2.5rs",
    "impreza"
  ]
];
  // Imagens do próprio jogo, carregadas da Need for Speed Wiki (nfs.fandom.com).
  const gameImages = {
    '106': '7/7d/NFSUG2_Peugeot_106_Stock_F.jpg',
    '206': '7/70/NFSUG2_Peugeot_206_Stock_F.jpg',
    'rsx': '1/16/NFSUG2_Acura_RSX_Stock_F.jpg',
    'a3': '4/4c/NFSUG2_Audi_A3_Stock_F.jpg',
    'tt': '8/83/NFSUG2_Audi_TT_Stock_F.jpg',
    'escalade': '9/92/NFSUG2_Cadillac_Escalade_Stock_F.jpg',
    'focus': '5/55/NFSUG2_Ford_Focus_Stock_F.jpg',
    'mustang': '8/8b/NFSUG2_Ford_Mustang_Stock_F.jpg',
    'civic': '6/67/NFSUG2_Honda_Civic_Stock_F.jpg',
    'h2': '9/97/NFSUG2_Hummer_H2_Stock_F.jpg',
    'tiburon': '7/70/NFSUG2_Hyundai_TiburonGTV6_Stock_F.jpg',
    'g35': '8/8d/NFSUG2_Infiniti_G35_Stock_F.jpg',
    'is300': '8/81/NFSUG2_Lexus_IS300_Stock_F.jpg',
    'navigator': 'c/cd/NFSUG2_Lincoln_Navigator_Stock_F.jpg',
    'mx5': 'c/cf/NFSUG2_Mazda_MX5_Stock_F.jpg',
    'rx7': '2/24/NFSUG2_Mazda_RX7_Stock_F.jpg',
    'rx8': '2/20/NFSUG2_Mazda_RX8_Stock_F.jpg',
    '3000gt': 'c/c0/NFSUG2_Mitsubishi_3000GT_Stock_F.jpg',
    'eclipse': '2/2b/NFSUG2_Mitsubishi_Eclipse_Stock_F.jpg',
    'evo': 'b/bd/NFSUG2_Mitsubishi_LancerEvolutionVIII_Stock_F.jpg',
    '240sx': 'd/d0/NFSUG2_Nissan_240SX_Stock_F.jpg',
    '350z': 'a/a0/NFSUG2_Nissan_350Z_Stock_F.jpg',
    'sentra': '2/21/NFSUG2_Nissan_SentraSERSpecV_Stock_F.jpg',
    'skyline': '6/6d/NFSUG2_Nissan_SkylineGTR_Stock_F.jpg',
    'gto': 'b/be/NFSUG2_Pontiac_GTO_Stock_F.jpg',
    'wrx': '9/9f/NFSUG2_Subaru_ImprezaWRXSTI_Stock_F.jpg',
    'celica': '4/47/NFSUG2_Toyota_Celica_Stock_F.jpg',
    'corolla': '0/01/NFSUG2_Toyota_Corolla_Stock_F.jpg',
    'supra': '3/32/NFSUG2_Toyota_Supra_Stock_F.jpg',
    'corsa': '1/16/NFSUG2_Vauxhall_Corsa18_Stock_F.jpg',
    'golf': '1/1e/NFSUG2_Volkswagen_GolfGTI_Stock_F.jpg',
    's2000': '1/19/NFSUG_Honda_S2000_Stock.jpg',
    'integra': '5/51/NFSUG_Acura_Integra_TypeR_Stock.jpg',
    'impreza': 'd/d7/NFSUG1_Subaru_Impreza_Stock_F.jpg'
  };
  // Modelo do carro pelo nome (usado pelas fotos e pelos vídeos).
  window.carModel = function carModel(name) {
    const normalized = String(name || '').normalize('NFKD').toLowerCase().replace(/[–—]/g, '-');
    return models.find(([part]) => normalized.includes(part))?.[1] || null;
  };
  window.carPhotos = function carPhoto(name) {
    const model = window.carModel(name);
    return model ? 'https://static.wikia.nocookie.net/nfs/images/' + gameImages[model] + '/revision/latest/scale-to-width-down/800?path-prefix=en' : null;
  };
})();
