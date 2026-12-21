import React from 'react';
import {View,Text,Pressable,TextInput,ScrollView,StyleSheet} from 'react-native';

export default function DiscoveryControls({mode,onMode,period,onPeriod,environment,onEnvironment,free,onFree,text,onText,category,onCategory,categories,expanded}){
 const chip=(label,selected,onPress,key=label)=><Pressable key={key} accessibilityRole="button" accessibilityState={{selected}} onPress={onPress} style={[s.chip,selected&&s.active]}><Text style={[s.chipText,selected&&s.activeText]}>{label}</Text></Pressable>;
 return <View style={s.controls}>
  <View style={s.modes} accessibilityRole="tablist">
   {[['events','Akce s termínem'],['places','Místa a výlety']].map(([value,label])=><Pressable key={value} accessibilityRole="tab" accessibilityState={{selected:mode===value}} style={[s.mode,mode===value&&s.modeOn]} onPress={()=>onMode(value)}><Text style={[s.modeText,mode===value&&s.modeTextOn]}>{label}</Text></Pressable>)}
  </View>
  <TextInput value={text} onChangeText={onText} placeholder={mode==='places'?'Hledat místo nebo výlet':'Hledat akci'} accessibilityLabel="Hledat podle názvu" autoCorrect={false} clearButtonMode="while-editing" style={s.search}/>
  {mode==='events'?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>{['Vše','Dnes','Víkend','7 dní','Zítra'].map(p=>chip(p==='Vše'?'Nadcházející':p,period===p,()=>onPeriod(p),p))}</ScrollView>:<Text style={s.note}>Bez pevného termínu. Před cestou ověřte provoz a sezónu.</Text>}
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
   {chip('Uvnitř',environment==='indoor',()=>onEnvironment(environment==='indoor'?'all':'indoor'))}
   {chip('Venku',environment==='outdoor',()=>onEnvironment(environment==='outdoor'?'all':'outdoor'))}
   {chip('Zdarma',free,()=>onFree(!free))}
   {(text||category!=='Vše'||environment!=='all'||free||period!=='Vše')?chip('Zrušit filtry',false,()=>{onText('');onCategory('Vše');onEnvironment('all');onFree(false);onPeriod('Vše')}):null}
  </ScrollView>
  {expanded?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>{['Vše',...categories.filter(Boolean)].map(c=>chip(c==='Vše'?'Všechny druhy':c,category===c,()=>onCategory(c),c))}</ScrollView>:null}
 </View>;
}
const s=StyleSheet.create({controls:{gap:10},modes:{flexDirection:'row',backgroundColor:'#eee7f5',borderRadius:15,padding:4,gap:4},mode:{flex:1,minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:6,borderRadius:12},modeOn:{backgroundColor:'#fff'},modeText:{fontSize:13,fontWeight:'700',color:'#615a70'},modeTextOn:{color:'#5b1599'},search:{minHeight:46,padding:13,borderWidth:1,borderColor:'#e6dff0',borderRadius:12,backgroundColor:'#fff'},row:{flexDirection:'row',gap:7},chip:{minHeight:42,paddingHorizontal:13,justifyContent:'center',borderRadius:22,backgroundColor:'#f3e7fb'},active:{backgroundColor:'#5b1599'},chipText:{fontSize:13,fontWeight:'700',color:'#221c2e'},activeText:{color:'#fff'},note:{fontSize:12,lineHeight:18,color:'#615a70'}});
