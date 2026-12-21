import React from 'react';
import {View,Text,Pressable,StyleSheet,Linking,Alert} from 'react-native';
import {ageLabel,priceLabel,dateLabel,registrationLabel} from './discovery.js';

export default function EventDetail({event,visual,saved,onBack,onSave,onDirections}){
 const p=event.practical||{};
 const open=url=>{if(/^https:\/\//i.test(url||''))Linking.openURL(url).catch(()=>Alert.alert('Odkaz se nepodařilo otevřít.'));};
 const fact=(label,value)=><View style={s.fact}><Text style={s.label}>{label}</Text><Text selectable style={s.value}>{value}</Text></View>;
 const booking=/^https:\/\//i.test(p.booking_url||'')?p.booking_url:null;
 return <>
  <Pressable accessibilityRole="button" onPress={onBack}><Text style={s.link}>‹ Zpět na nabídku</Text></Pressable>
  {visual}
  <Text style={s.label}>{event.kind==='place'?'MÍSTO / VÝLET':event.category?.toUpperCase()||'RODINNÁ AKCE'}</Text>
  <Text accessibilityRole="header" style={s.title}>{event.title}</Text>
  <View style={s.box}>
   {fact(event.kind==='place'?'NÁVŠTĚVA':'TERMÍN',dateLabel(event))}
   {fact('MÍSTO',[event.venue,event.city].filter(Boolean).join(' · '))}
   {fact('CENA',priceLabel(event))}
   {p.price_note?<Text style={s.note}>{p.price_note}</Text>:null}
   {fact('PRO DĚTI',ageLabel(event))}
   {fact('PROSTŘEDÍ',({indoor:'Uvnitř',outdoor:'Venku',both:'Uvnitř i venku'})[event.environment]||'Neuvedeno')}
  </View>
  <Text style={s.heading}>{event.kind==='place'?'Co vás tu čeká':'O akci'}</Text>
  <Text selectable style={s.copy}>{event.description||'Popis zatím není k dispozici.'}</Text>
  <View style={s.notice}>
   <Text style={s.heading}>{event.kind==='place'?'Kdy vyrazit':'Před návštěvou'}</Text>
   <Text style={s.copy}>{p.opening_hours_note||(event.kind==='place'?'Aktuální otevírací dobu ověřte před cestou na webu místa.':'Případné změny programu ověřte u pořadatele.')}</Text>
   {p.seasonal?<Text style={s.season}>Sezónní provoz</Text>:null}
   {p.visit_note?<Text style={s.copy}>{p.visit_note}</Text>:null}
  </View>
  <View style={s.box}>
   <Text style={s.heading}>Rezervace a vstupenky</Text>
   <Text style={s.copy}>{registrationLabel(event)}</Text>
   {booking?<Pressable accessibilityRole="link" style={s.button} onPress={()=>open(booking)}><Text style={s.white}>Přejít na rezervaci / vstupenky ↗</Text></Pressable>:null}
  </View>
  <View style={s.row}>
   <Pressable accessibilityRole="button" style={[s.button,{flex:1}]} onPress={onDirections}><Text style={s.white}>Navigovat</Text></Pressable>
   <Pressable accessibilityRole="button" accessibilityState={{selected:saved}} style={[s.save,{flex:1}]} onPress={onSave}><Text style={s.saveText}>{saved?'♥ Uloženo':'♡ Uložit tip'}</Text></Pressable>
  </View>
  <View style={s.box}>
   <Text style={s.label}>INFORMACE ZE ZDROJE</Text>
   <Text style={s.note}>{event.verified_at?'Ověřeno '+new Date(event.verified_at).toLocaleDateString('cs-CZ',{timeZone:'Europe/Prague'}):'Datum ověření neuvedeno'}</Text>
   {/^https:\/\//i.test(event.source_url||'')?<Pressable accessibilityRole="link" onPress={()=>open(event.source_url)}><Text style={s.link}>Otevřít původní zdroj ↗</Text></Pressable>:<Text style={s.note}>Odkaz na zdroj není dostupný.</Text>}
  </View>
 </>;
}
const s=StyleSheet.create({title:{fontSize:30,lineHeight:35,fontWeight:'900',letterSpacing:-1,color:'#221c2e'},heading:{fontSize:19,fontWeight:'800',color:'#221c2e'},box:{padding:16,borderRadius:16,backgroundColor:'#fff',borderWidth:1,borderColor:'#e6dff0',gap:12},fact:{gap:4},label:{fontSize:10,letterSpacing:1,fontWeight:'800',color:'#5b1599'},value:{fontSize:16,lineHeight:23,color:'#221c2e',fontWeight:'600'},copy:{fontSize:15,lineHeight:23,color:'#423b4c'},note:{fontSize:12,lineHeight:18,color:'#615a70'},notice:{padding:16,borderRadius:16,backgroundColor:'#fff4cf',gap:10},season:{color:'#804e00',fontWeight:'800'},row:{flexDirection:'row',gap:10},button:{minHeight:48,padding:13,borderRadius:12,backgroundColor:'#5b1599',alignItems:'center',justifyContent:'center'},white:{color:'#fff',fontWeight:'700',textAlign:'center'},save:{minHeight:48,padding:13,borderRadius:12,backgroundColor:'#f3e7fb',alignItems:'center',justifyContent:'center'},saveText:{color:'#5b1599',fontWeight:'800'},link:{color:'#5b1599',fontWeight:'700',paddingVertical:8}});
