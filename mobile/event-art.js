// Original generated editorial illustrations, bundled for offline use.
// These depict themes, not the actual event, venue or production.
export const eventArt = {
 book: {source:require('./assets/events/topic-00.jpg'),label:'Pohádková kniha'},
 nativity: {source:require('./assets/events/topic-01.jpg'),label:'Betlém'},
 tree: {source:require('./assets/events/topic-02.jpg'),label:'Vánoční stromeček'},
 museum: {source:require('./assets/events/topic-03.jpg'),label:'Kostýmovaná prohlídka'},
 dance: {source:require('./assets/events/topic-04.jpg'),label:'Rodinný ples'},
 witch: {source:require('./assets/events/topic-05.jpg'),label:'Čarodějnice a havran'},
 cinema: {source:require('./assets/events/topic-06.jpg'),label:'Zimní kino'},
 puppet: {source:require('./assets/events/topic-07.jpg'),label:'Loutkové divadlo'},
 knight: {source:require('./assets/events/topic-08.jpg'),label:'Pohádkový rytíř'},
 pigs: {source:require('./assets/events/topic-09.jpg'),label:'Tři prasátka'},
 devil: {source:require('./assets/events/topic-10.jpg'),label:'Pohádkový čert'},
 angel: {source:require('./assets/events/topic-11.jpg'),label:'Pohádkový anděl'}
};

export function eventArtKey(event){
 const title=String(event.title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/betlem|jeslic/.test(title))return 'nativity';
 if(/stromec|stromk/.test(title))return 'tree';
 if(/kostym|prohlidk/.test(title))return 'museum';
 if(/ples|tanc/.test(title))return 'dance';
 if(/carodej/.test(title))return 'witch';
 if(/masopust|loutk/.test(title))return 'puppet';
 if(/mec|rytir/.test(title))return 'knight';
 if(/prasat/.test(title))return 'pigs';
 if(/cert/.test(title))return 'devil';
 if(/andel/.test(title))return 'angel';
 if(event.category==='Kino')return 'cinema';
 if(/divadl/.test(title))return 'puppet';
 if(/pohad|kubast|knih/.test(title))return 'book';
 return null;
}
