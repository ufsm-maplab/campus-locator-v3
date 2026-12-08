// Synonyms describe a type of place. Unit aliases identify particular buildings.
export const synonyms = [
 {term:'restaurante', pattern:/\b(?:ru|restaurantes?(?:\s+universitarios?)?)\b/g},
 {term:'banheiro', pattern:/\b(?:wc|banheiros?|sanitarios?)\b/g}
];

export const units = [
 {aliases:['CT','Centro de Tecnologia'], buildings:['07','09','09A','09B','09C','09D','09E','09F','10','10A','61M']},
 {aliases:['CCSH','Centro de Ciências Sociais e Humanas'], buildings:['74A','74B','74C','74D','74E','74F']}
];
