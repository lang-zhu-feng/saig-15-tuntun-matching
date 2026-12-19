function intent(sites){
 const traits=['热食','饮品','快递','易碎品','教材','文学','大件','轻物']
 const keywords=[/热干面|早餐|午餐|午饭|晚餐|早饭|晚饭|盒饭|米饭|面条|馄饨|饺子|包子|热食|炒饭|一份面/,/饮[料品]|奶茶|豆浆|牛奶|咖啡|果汁|可乐/,/包裹|快递|驿站|取件|快件/,/易碎|玻璃|陶瓷|花瓶/,/教材|课本|教科书|高数|词典|习题/,/文学|散文|小说|诗集|漫画/,/重物|大件|行李|一箱|桌子|搬水|纸箱|箱子/,/轻物|小件|轻便|文件|资料袋/]
 function parse(title){
   const tags=traits.filter((s,i)=>keywords[i].test(title))
   const kind=[/带饭|捎饭|外卖|食物/,/取件|快递|包裹|驿站/,/借书|还书|借.{0,6}书|还.{0,6}书/,/搬|抬/].findIndex(re=>re.test(title))
   return {tags,kind:kind>=0?kind:tags.length?Math.floor(traits.indexOf(tags[0])/2):-1,site:sites.findIndex(v=>title.includes(v))}
 }
 return {traits,parse}
}
if(typeof module!=='undefined')module.exports=intent
