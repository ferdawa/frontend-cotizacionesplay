import { evaluatePrice, freshness, storeStats } from "./Intelligence";

const now=Date.parse("2026-12-28T03:05:00Z");
const game={priceTrend:{average:50000,days:3}};
const offer={verifiedAt:now-60000,price:45000,availability:"stock"};

test("separa el cambio de fecha chilena de la antigüedad de la consulta",()=>{
  expect(freshness(offer,now)).toMatchObject({today:true,recent:true,stock:true});
  const yesterday={...offer,verifiedAt:now-600000};
  expect(freshness(yesterday,now)).toMatchObject({today:false,recent:true});
  expect(evaluatePrice(game,yesterday,now).ranked).toBe(false);
  expect(freshness({...offer,verifiedAt:now-86400000},now).stock).toBe(false);
});

test("recomienda solo con historial y ofertas nuevas recientes y comparables",()=>{
  expect(evaluatePrice(game,offer,now)).toMatchObject({title:"Buen momento para comprar",ranked:true});
  expect(evaluatePrice(game,{...offer,price:55000},now).title).toBe("Conviene esperar");
  expect(evaluatePrice(game,{...offer,price:51000},now).title).toBe("Precio habitual");
  expect(evaluatePrice({priceTrend:{average:50000,days:2}},offer,now).rate).toBeUndefined();
  for(const patch of [{format:"digital"},{condition:"used"},{verifiedAt:null},{verifiedAt:now+1}]){
    expect(evaluatePrice(game,{...offer,...patch},now).ranked).toBeFalsy();
  }
  expect(evaluatePrice(game,offer,now,true).ranked).toBeFalsy();
});

test("agrega mínimos diarios por vendedor y formato respetando los días sin datos",()=>{
  const row={day:"2026-12-02",store:"Paris",format:"Físico",price:32000};
  const stats=storeStats([row,{...row,price:35000},{...row,day:"2026-11-28",price:40000},
    {...row,format:"Digital",price:22000}]);
  expect(stats[0]).toMatchObject({change:null,days:1});
  expect(stats[1]).toMatchObject({change:-8000,average:36000,days:2,min:32000,last:32000});
});
