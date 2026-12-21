import React from 'react';
import {View,Text,Pressable,StyleSheet,Linking,Alert} from 'react-native';

export const PRIVACY_URL='https://jakubstrelec12-debug.github.io/rodinny-radar/privacy/';
export const SUPPORT_URL='https://jakubstrelec12-debug.github.io/rodinny-radar/support/';
export default function SupportPanel({onReset}){
 const open=url=>Linking.openURL(url).catch(()=>Alert.alert('Odkaz se nepodařilo otevřít.'));
 return <View style={s.box}>
  <Text style={s.title}>O aplikaci a soukromí</Text>
  <Text style={s.copy}>Kam s dětmi · 0.6.1</Text>
  <Text style={s.copy}>Tipy pro Jindřichův Hradec a okolí. Dětské profily a uložené tipy zůstávají v tomto zařízení.</Text>
  <Pressable accessibilityRole="link" onPress={()=>open(PRIVACY_URL)}><Text style={s.link}>Zásady soukromí ↗</Text></Pressable>
  <Pressable accessibilityRole="link" onPress={()=>open(SUPPORT_URL)}><Text style={s.link}>Podpora a časté dotazy ↗</Text></Pressable>
  <Pressable accessibilityRole="link" onPress={()=>open('mailto:jakubstrelec12@gmail.com?subject=Kam%20s%20d%C4%9Btmi%20%E2%80%93%20podpora')}><Text style={s.link}>Napsat na podporu</Text></Pressable>
  <Pressable accessibilityRole="button" onPress={onReset}><Text style={s.danger}>Smazat profily a místní nastavení</Text></Pressable>
 </View>;
}
const s=StyleSheet.create({box:{padding:16,borderRadius:16,backgroundColor:'#fff',borderWidth:1,borderColor:'#e6dff0',gap:10},title:{fontSize:20,fontWeight:'800',color:'#221c2e'},copy:{color:'#615a70',lineHeight:20},link:{color:'#5b1599',fontWeight:'700',paddingVertical:8},danger:{color:'#a03a29',fontWeight:'700',paddingVertical:8}});
