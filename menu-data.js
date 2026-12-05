// Menu et infos du restaurant Saveur Express (d'après vos photos). Format des lignes : catégorie|nom|prix|description
export const INFO = {
  nom: "Saveur Express",
  slogan: "Spécialités africaines & Fast food",
  adresse: "Porto-Novo, Dowa, 9ème rue à gauche après le carrefour Héssou en allant à Louho",
  tel: "+2290146506870", telAff: "01 46 50 68 70", facebook: "Restaurant Saveur Express",
  horaires: [["Lundi", "12h à 22h"], ["Mardi", "12h à 22h"], ["Mercredi", "12h à 22h"], ["Jeudi", "12h à 22h"], ["Vendredi", "12h à 22h"], ["Samedi", "12h à 00h"], ["Dimanche", "12h à 00h"]]
};
export const ACCOMP = ["Riz blanc", "Riz au gras", "Riz au curry", "Riz créole", "Frite", "Alloco", "Attiéké", "Couscous", "Pâte rouge", "Pâte blanche", "Télibô", "Piron", "Akassa"];
export const CATS = ["Salades", "Pâtes alimentaires", "Chawarmas", "Burgers", "Paninis", "Pâtisseries", "Crêpes", "Pizzas", "Poulets", "Pintades", "Poissons", "Sauces", "Autres résistances", "Accompagnements payants", "Glaces", "Laits", "Milk-shakes", "Jus de fruits & eaux", "Boissons chaudes", "Boissons glacées", "Consos", "Cocktails alcoolisés", "Cocktails non-alcoolisés", "Vins"];
export const BOISSONS = ["Laits", "Milk-shakes", "Jus de fruits & eaux", "Boissons chaudes", "Boissons glacées", "Consos", "Cocktails alcoolisés", "Cocktails non-alcoolisés", "Vins"];
export const CAT_EMOJI = { "Salades": "🥗", "Pâtes alimentaires": "🍝", "Chawarmas": "🌯", "Burgers": "🍔", "Paninis": "🥪", "Pâtisseries": "🥐", "Crêpes": "🥞", "Pizzas": "🍕", "Poulets": "🍗", "Pintades": "🍗", "Poissons": "🐟", "Sauces": "🥘", "Autres résistances": "🍖", "Accompagnements payants": "🍟", "Glaces": "🍦", "Laits": "🥛", "Milk-shakes": "🥤", "Jus de fruits & eaux": "🍹", "Boissons chaudes": "☕", "Boissons glacées": "🍺", "Consos": "🥃", "Cocktails alcoolisés": "🍸", "Cocktails non-alcoolisés": "🍹", "Vins": "🍷" };
// Image par catégorie (lien https). Vide = tuile Saveur Express. Remplie plus simplement depuis l'appli : Menu > "Image d'une catégorie entière".
export const CAT_IMG = {};
export const SEED = `
Salades|Salade Composée|3000|Laitue, carotte, betterave, concombre, oignon, tomate, oeuf dur
Salades|Salade d'avocat au crevette|3000|Laitue, avocat, crevette, tomate, oignon, oeuf dur
Salades|Salade Béninoise|3000|Laitue, spag, oeuf dur, gésier, carotte, betterave
Pâtes alimentaires|Spaghetti Bolognaise|2500|Spag, sauce bolognaise, fromage gruyère, persil
Pâtes alimentaires|Spaghetti Saveur du Chef|1500|Spag, viande de boeuf, carotte, petit pois, poivre blanc, oeuf dur
Pâtes alimentaires|Coquillette au saucisse|1500|Pâte coquillette, saucisse, carotte, petit pois, poivre blanc
Pâtes alimentaires|Spaghetti Saveur Express|3500|Spag, sauce crème, viande de caille, champignon, fromage, persil
Chawarmas|Chawarma Saveur Express|3000|Caille, Mozza, Sauce vinaigrette, Oignon, Tomate, Laitue, Choux
Chawarmas|Chawarma Viande|1500|
Chawarmas|Chawarma Poulet|2000|
Chawarmas|Chawarma Vegetarien|1200|
Burgers|Hamburger (sandwich)|3000|Viande, cheese, vinaigrette, oignon, tomate, laitue
Burgers|Hamburger (plat)|4000|Viande, cheese, vinaigrette, oignon, tomate, laitue
Burgers|Double Burger (sandwich)|4000|Double viande, cheese, vinaigrette, oignon, tomate, laitue
Burgers|Double Burger (plat)|5000|Double viande, cheese, vinaigrette, oignon, tomate, laitue
Burgers|Chicken Burger (sandwich)|3000|Blanc de poulet, vinaigrette, laitue, cheese, oignon, tomate
Burgers|Chicken Burger (plat)|4000|Blanc de poulet, vinaigrette, laitue, cheese, oignon, tomate
Burgers|Double Chicken B. (sandwich)|4000|Double blanc de poulet, vinaigrette, laitue, cheese, oignon, tomate
Burgers|Double Chicken B. (plat)|5000|Double blanc de poulet, vinaigrette, laitue, cheese, oignon, tomate
Paninis|Panini au Jambon-oeuf|1500|
Paninis|Panini à la viande hâchée|1500|
Paninis|Panini au poulet|2000|
Pâtisseries|Pain au raisin|500|
Pâtisseries|Croissant|500|
Pâtisseries|Friand au poisson|500|
Pâtisseries|Friand à la viande|500|
Pâtisseries|Pain au chocolat|600|
Crêpes|Crêpe salée|1500|
Crêpes|Crêpe banane|1500|
Crêpes|Crêpe Nutella|1500|
Crêpes|Crêpe jambon|2000|
Pizzas|Pizza Viande (moyenne)|4000|
Pizzas|Pizza Viande (grande)|6000|
Pizzas|Pizza Reine (moyenne)|5000|Sauce tomate, jambon, fromage, champignon, olive noir, origan
Pizzas|Pizza Reine (grande)|7000|Sauce tomate, jambon, fromage, champignon, olive noir, origan
Pizzas|Pizza du pêcheur (moyenne)|5500|Sauce crème, Fromage, Crevette, Champignon, Basilic
Pizzas|Pizza du pêcheur (grande)|7500|Sauce crème, Fromage, Crevette, Champignon, Basilic
Pizzas|Pizza Saveur Express (moyenne)|6500|Sauce crème, Viande de caille, Fromage, Jambon, Champignon, Origan
Pizzas|Pizza Saveur Express (grande)|8000|Sauce crème, Viande de caille, Fromage, Jambon, Champignon, Origan
Poulets|Poulet chair braisé|4000|
Poulets|Poulet sauté aux légumes|5500|
Poulets|Kedjenou au poulet|5000|
Poulets|Brochette blanc de poulet|3000|
Poulets|Poulet bicyclette braisé|3000|
Poulets|Bomiwo|3000|
Pintades|Pintade sautée aux légumes|6000|
Pintades|Pintade entière|9000|
Pintades|Pintade demi|5000|
Poissons|Tilapia braisé (petit)|4000|
Poissons|Tilapia braisé (grand)|5000|
Poissons|Bar braisé (petit)|4000|
Poissons|Bar braisé (grand)|5000|
Poissons|Carpe braisé (petit)|4000|
Poissons|Carpe braisé (grand)|5000|
Sauces|Sauce Gbô-ta (grande)|10000|
Sauces|Sauce Gbô-ta (petite)|7000|
Sauces|Sauce d'arachide|3000|
Sauces|Sauce adidon|3000|
Sauces|Sauce légume|3000|
Sauces|Sauce Tomate|4000|
Sauces|Monyo|4000|
Autres résistances|Brochette d'escargot|4000|
Autres résistances|Friture d'escargot|4000|
Autres résistances|Steak grillé à l'ail|3000|
Autres résistances|Lapin braisé|4000|
Autres résistances|Caille braisé|2500|
Autres résistances|Aileron braisé|2500|
Accompagnements payants|Extra Portion|500|
Accompagnements payants|Portion Frite|1000|
Accompagnements payants|Portion Alloco|1000|
Accompagnements payants|Légûmes sautés|1500|
Accompagnements payants|Pommes de terre sautés|1500|
Glaces|Glace Vanille|1000|
Glaces|Glace Chocolat|1000|
Glaces|Glace Fraise|1000|
Glaces|Glace Menthe|1000|
Glaces|Glace Combo|1800|
Glaces|Fanice 145ml|250|
Glaces|Fanice 150ml|500|Vanille, Chocolat, Fraise
Glaces|Fanice 250ml|1000|Vanille, Chocolat, Fraise
Laits|Menthe au lait|1500|Sirop de menthe, Lait en poudre, Lait entier
Laits|Baobab au lait|1500|Baobab, Lait concentré
Laits|Lait caillé|700|
Laits|Dêguê|1000|
Milk-shakes|Milkshake Vanille|2000|Glace vanille, Lait entier
Milk-shakes|Milkshake Chocolat|2000|Cacao, Glace vanille, Lait entier
Milk-shakes|Milkshake Spéculos|2000|Biscuit spéculos, Glace vanille, Lait entier
Milk-shakes|Milkshake Menthe|2500|Glace vanille, Sirop de menthe, Rhum crème
Jus de fruits & eaux|Jus Saveur Express|1000|Ananas, Pastèque, Gingembre, Orange
Jus de fruits & eaux|Pamplemousse Stimulant|1500|Pamplemousse, Orange
Jus de fruits & eaux|Fandango|600|
Jus de fruits & eaux|FIFA|700|
Jus de fruits & eaux|Comtesse|700|
Jus de fruits & eaux|Kwabo|700|
Jus de fruits & eaux|Posso Citron|700|
Jus de fruits & eaux|Posso Gazéifié|700|
Jus de fruits & eaux|Aquabelle|700|
Boissons chaudes|Lipton|500|
Boissons chaudes|Citronnelle|500|
Boissons chaudes|Menthe|500|
Boissons chaudes|Nescafe sucré|700|
Boissons chaudes|Thé mojito|1000|
Boissons chaudes|Chocolat sucré|1000|
Boissons glacées|Béninoise|500|
Boissons glacées|Sombrero|500|
Boissons glacées|Chill|500|
Boissons glacées|Malta café|500|
Boissons glacées|Sucrerie|500|
Boissons glacées|Beaufort (petit)|700|
Boissons glacées|Beaufort (grand)|1000|
Boissons glacées|Hagbê|700|
Boissons glacées|Castel|800|
Boissons glacées|Pils|1000|
Boissons glacées|Doppel|1000|
Boissons glacées|Eku|1000|
Boissons glacées|Guinness|1000|
Boissons glacées|Flag|1000|
Boissons glacées|Rox|1000|
Boissons glacées|Vody|1000|
Boissons glacées|Heineken|1000|
Boissons glacées|XXL|1000|
Boissons glacées|Savana|1500|
Boissons glacées|Desperado|1500|
Consos|Sodabi pur|500|
Consos|Rhum crème|1500|
Consos|Martini|1500|
Consos|Campari|1500|
Consos|Orange Sec|1500|
Consos|Jack Daniel|2000|
Consos|Red Label|2000|
Consos|Black Label|2000|
Cocktails alcoolisés|Cuba Libre|2500|Rhum blanc, Coca, Citron
Cocktails alcoolisés|Punch Planteur|2500|Rhum brun, Citron jaune, Orange, Sirop de canne
Cocktails alcoolisés|Eclat d'été|3000|Sirop de menthe, Sirop de citron, Heineken, Limonade
Cocktails alcoolisés|Rainbow Paradise|3000|Grenadine, Ananas, Curaçao bleu, Vodka
Cocktails alcoolisés|Blue Long Island|3500|Vodka, Gin, Rhum, Tequila, Curaçao bleu, Sirop de citron, Sirop de canne
Cocktails alcoolisés|Saveur Express (cocktail)|2500|Cocktail surprise du Barman
Cocktails non-alcoolisés|Tropic Menthe|2000|Ananas, Citron vert, Sirop de menthe
Cocktails non-alcoolisés|Rio|2000|Grenadine, Ananas/Orange, Limonade
Cocktails non-alcoolisés|Tropical Blue|2000|Curaçao bleu, Limonade, Orange
Cocktails non-alcoolisés|Coco À Saï|2500|Curaçao bleu, Sirop de citron, Redbull
Cocktails non-alcoolisés|Pina Colada|2000|Ananas, Lait de coco, Lait concentré
Vins|Révélation|6000|
Vins|Muscador|4000|
Vins|Baron de Saint-ciers|4500|
Vins|Château Belleville|3000|
Vins|Charlotte|5000|
Vins|Château Thibaut|4500|
Vins|Pierlant|7500|
Vins|Mouton Cadet|8000|
`;
