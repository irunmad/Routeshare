import React, { useCallback, useEffect, useRef, useState } from 'react';
import { adminCancelTestPassengerRequest, getTestReadiness, TestReadiness, getTestFinanceJournal, TestFinanceJournal, completeTestTrip, getTestWallet, startTestTrip, topupTestWallet, TestWallet, acceptTestPassengerRequest, cancelTestPassengerRequest, createTestPassengerRequest, listTestPassengerRequests, registerTestProfile, releaseTestPassengerRequest, TestPassengerRequest } from './src/lib/testRequests';
import { StatusBar } from 'expo-status-bar';
import {
  SafeAreaView,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity as NativeTouchableOpacity,
  View,
} from 'react-native';

// Shared graphite finish for filled, neutral controls; semantic colors stay intact.
function TouchableOpacity(props: React.ComponentProps<typeof NativeTouchableOpacity>) {
  const flat=StyleSheet.flatten(props.style)||{};
  const bg=flat.backgroundColor;
  const neutral=typeof bg==='string'&&/^#[0-9a-f]{6}$/i.test(bg)&&(()=>{const rgb=bg.slice(1).match(/../g)!.map(v=>parseInt(v,16));return Math.max(...rgb)-Math.min(...rgb)<24;})();
  const finish=neutral?{borderTopWidth:1,borderTopColor:'#FFFFFF35',borderBottomWidth:1,borderBottomColor:'#00000055',shadowColor:'#000',shadowOpacity:.23,shadowRadius:3,shadowOffset:{width:0,height:2},...(Platform.OS==='web'?{backgroundImage:'linear-gradient(180deg, rgba(255,255,255,.13), rgba(255,255,255,.025) 48%, rgba(0,0,0,.12))'}:{})}:null;
  return <NativeTouchableOpacity {...props} activeOpacity={props.activeOpacity??.78} style={[props.style,finish]}/>;
}
type TestProfile = { id: string; name: string; phone: string; gender: 'male' | 'female' | 'other'; avatar: string };
const PROFILE_KEY = 'routeshare.local-test-profiles';
function loadProfiles(): TestProfile[] {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return [];
  try { return JSON.parse(window.localStorage.getItem(PROFILE_KEY) || '[]'); } catch { return []; }
}
function testUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16); return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}
type Mode = 'passenger' | 'driver' | 'admin';
type Design = 'classic' | 'new';
const initialDesign = (): Design => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'classic';
  const query = new URLSearchParams(window.location.search).get('design');
  return query === 'new' ? 'new' : 'classic';
};
type Tab = 'home' | 'trips' | 'messages' | 'profile';

const sampleTrips = [
  { id: '1', from: 'Київ', to: 'Житомир', time: 'Сьогодні, 14:30', price: '180 грн', seats: '2 місця', driver: 'Олександр', car: 'Skoda Octavia', color: '#7CC8D6' },
  { id: '2', from: 'Київ', to: 'Черкаси', time: 'Сьогодні, 17:00', price: '320 грн', seats: '3 місця', driver: 'Андрій', car: 'Volkswagen Passat', color: '#8EA8FF' },
  { id: '3', from: 'Бровари', to: 'Київ', time: 'Завтра, 08:15', price: '75 грн', seats: '1 місце', driver: 'Марина', car: 'Toyota Corolla', color: '#F2B76B' },
];

const navSvgPaths: Record<string, string> = {
  listClassic: '<rect x="2.5" y="3" width="19" height="18" rx="3"/><path d="M8 8h10M8 12h10M8 16h7"/><circle cx="5.5" cy="8" r=".7" fill="url(#metal)"/><circle cx="5.5" cy="12" r=".7" fill="url(#metal)"/><circle cx="5.5" cy="16" r=".7" fill="url(#metal)"/>',
  mapClassic: '<path d="m2.5 6 6-3 7 3 6-3v15l-6 3-7-3-6 3zM8.5 3v15M15.5 6v15"/><path d="M5 14q4-8 8-3t6-2" stroke-dasharray="2 2"/><circle cx="5" cy="14" r="1.2" fill="url(#metal)"/><circle cx="19" cy="9" r="1.2" fill="url(#metal)"/>',
  offerClassic: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/><path d="m13 16 2 2 4-5"/>',
  listNew: '<rect x="2.5" y="3" width="19" height="18" rx="3"/><path d="M8 8h10M8 12h10M8 16h7"/><circle cx="5.5" cy="8" r=".7"/><circle cx="5.5" cy="12" r=".7"/>',
  mapNew: '<path d="m2.5 6 6-3 7 3 6-3v15l-6 3-7-3-6 3zM8.5 3v15M15.5 6v15"/><path d="M5 14q4-8 8-3t6-2" stroke-dasharray="2 2"/>',
  offerNew: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/><path d="m13 16 2 2 4-5"/>',
};
function NavGraphic({ kind, active, design }: { kind: 'list' | 'map' | 'offer'; active: boolean; design: Design }) {
  const stroke = design === 'new' ? (active ? '#FFFFFF' : '#146E87') : (active ? '#70C5AD' : '#8495A8');
  const key = kind + (design === 'new' ? 'New' : 'Classic');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24"><defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFFFFF"/><stop offset=".42" stop-color="' + stroke + '"/><stop offset="1" stop-color="#436A7C"/></linearGradient><filter id="glow"><feGaussianBlur stdDeviation=".55"/></filter></defs><g fill="none" stroke="url(#metal)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + navSvgPaths[key] + '</g><path d="M5 3h14" stroke="#FFFFFF" opacity=".3" stroke-width=".5"/></svg>';
  return <Image source={{ uri: 'data:image/svg+xml,' + encodeURIComponent(svg) }} style={{ width: 28, height: 28 }} resizeMode="contain" />;
}

type Coordinates = { lat: number; lon: number };
type MapPoint = [longitude: number, latitude: number];
type MapStop = MapPoint | string | null;
type MapRoute = { radiusKm?: number[]; pointsOnly?: boolean; stops: MapStop[]; color: string; kind: 'driver' | 'passenger' | 'demo'; separate?: boolean; occupancy?: number[]; approach?: MapPoint[]; departure?: MapPoint[]; stopNumbers?: number[]; stopKinds?: ('pickup'|'dropoff')[] };
type AddressSuggestion = Coordinates & { district?: string; label: string; houseNumber?: string; source?: 'gps' | 'map' };

const passengerGpsLabel = 'Моє місцеположення';
const neutralRouteColor = '#171b23';
const priorityColors = ['#FF183D', '#35FF31', '#007BFF'];
const toMapPoint = ({ lon, lat }: Coordinates): MapPoint => [lon, lat];

function parseGpsAddress(label: string): Coordinates | null {
  const match = /^GPS (-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/.exec(label);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

function requestMapStop(label: string): MapStop {
  const point = parseGpsAddress(label);
  if (point) return toMapPoint(point);
  return label === passengerGpsLabel ? null : label;
}

function displayTestAddress(label: string): string {
  return parseGpsAddress(label) ? 'Адресу не визначено' : label;
}
async function lookupAddresses(query: string): Promise<AddressSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const normalize = (v: string) => v.toLocaleLowerCase('uk-UA').replace(/[’']/g, '');
  const center = {lat:50.45,lon:30.52};
  const unique = new Map<string,AddressSuggestion>();
  const add = (row:AddressSuggestion) => {
    if (!Number.isFinite(row.lat)||!Number.isFinite(row.lon)||!row.label) return;
    const key=normalize(row.label)+'|'+row.lat.toFixed(4)+'|'+row.lon.toFixed(4);
    if(!unique.has(key)) unique.set(key,row);
  };
  let lastError = '';
  const endpoints=[
    'https://photon.komoot.io/api/?limit=25&lat=50.45&lon=30.52&q='+encodeURIComponent(q),
    'https://photon.komoot.io/api/?limit=25&lat=50.45&lon=30.52&q='+encodeURIComponent(q+', Київ'),
  ];
  for(const url of endpoints){
    try {
      const response=await fetch(url);
      if(!response.ok){lastError='Photon HTTP '+response.status;continue;}
      const data=await response.json();
      for(const f of Array.isArray(data.features)?data.features:[]){
        const p=f.properties||{},coords=f.geometry?.coordinates;
        if(!Array.isArray(coords)||p.countrycode&&String(p.countrycode).toUpperCase()!=='UA')continue;
        add({label:[p.name,p.street&&p.street!==p.name?p.street:'',p.housenumber,p.city||p.locality||p.county].filter(Boolean).join(', '),lon:Number(coords[0]),lat:Number(coords[1]),houseNumber:p.housenumber,district:p.district||p.suburb||p.locality});
      }
    }catch(e){lastError=String(e);}
    if(unique.size>=8)break;
  }
  // Ukrainian-language fallback for missing streets and house numbers.
  if(unique.size<5 || ![...unique.values()].some(p=>/київ|kyiv|kiev/i.test(p.label)&&Math.hypot((p.lat-center.lat)*111,(p.lon-center.lon)*71)<28)){
    try {
      const url='https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=12&countrycodes=ua&accept-language=uk&q='+encodeURIComponent(q+', Київ, Україна');
      const response=await fetch(url,{headers:{'Accept-Language':'uk'}});
      if(response.ok){
        const data=await response.json();
        for(const p of Array.isArray(data)?data:[]){
          const addr=p.address||{};
          const road=addr.road||addr.pedestrian||addr.residential||addr.neighbourhood||p.name;
          const place=addr.city||addr.town||addr.village||addr.suburb||'Київ';
          add({label:[road,addr.house_number,place].filter(Boolean).join(', '),lon:Number(p.lon),lat:Number(p.lat),houseNumber:addr.house_number,district:addr.city_district||addr.borough||addr.suburb});
        }
      }
    }catch(e){lastError=String(e);}
  }
  const score=(p:AddressSuggestion)=>{
    const d=Math.hypot((p.lat-center.lat)*111,(p.lon-center.lon)*71);
    const label=normalize(p.label);
    const search=normalize(q);
    const kyiv=/київ|киев|kyiv|kiev/i.test(p.label);
    const inCity=kyiv && d<28;
    const starts=label.startsWith(search);
    const exact=label.includes(search);
    // The requested Kyiv street must outrank same-named streets in remote villages.
    return (inCity?1000:0)+(starts?150:0)+(exact?90:0)-d*2;
  };
  const rows=[...unique.values()].sort((a,b)=>score(b)-score(a)).slice(0,12);
  if(!rows.length&&lastError)throw Error('Пошук адрес недоступний: '+lastError);
  return rows;
}

const isAddressPlace=(label:string)=>/метро|станція|торгов|трц|тц |mall|shopping|супермаркет|вокзал|аеропорт/i.test(label);
async function resolveOptionalHouse(street:string,house:string,streetPoint?:AddressSuggestion|null):Promise<{point:AddressSuggestion;approximate:boolean}|null>{
  const number=house.trim();
  if(!number)return streetPoint?{point:streetPoint,approximate:false}:null;
  const exact=await lookupHouse(street,number);
  if(exact)return {point:exact,approximate:false};
  const rows=streetPoint?[streetPoint]:await lookupAddresses(street);
  const base=rows.find(p=>p.label===street)||rows[0];
  return base?{point:{...base,label:base.label+', '+number+' (орієнтовно)',houseNumber:number},approximate:true}:null;
}
async function lookupHouse(street: string, number: string): Promise<AddressSuggestion | undefined> {
  const rows = await lookupAddresses(street + ' ' + number.trim());
  const normalize = (value: string) => value.toLowerCase().replace(/\s/g, '');
  const target = normalize(number);
  return rows.find(point => point.houseNumber && normalize(point.houseNumber) === target);
}
async function resolveAddress(label: string): Promise<AddressSuggestion | null> {
  const gps = parseGpsAddress(label);
  if (gps) return { ...gps, label: 'Адресу не визначено', source: 'gps' };
  if (label === passengerGpsLabel) return null;
  const rows = await lookupAddresses(label);
  return rows[0] || null;
}
function reverseLabel(data: any, fallback: string) {
  const a = data.address || {};
  const street = a.road || a.pedestrian || a.square || a.residential || a.footway;
  const name = data.name || a.shop || a.amenity;
  const address=[street,a.house_number].filter(Boolean).join(', ');
  const poi=name&&name!==street&&name!==a.house_number?name:'';
  return {label:(poi?[poi,address].filter(Boolean).join(' · '):address?(a.house_number?address:'Поруч із '+address):'')||a.suburb||a.village||fallback,district:a.city_district||a.borough||a.suburb||a.neighbourhood||a.quarter||a.city||a.town||a.village||''};
}
async function readablePoint(lat:number,lon:number,source:'gps'|'map'):Promise<AddressSuggestion>{
  const fallback='Адресу не визначено';
  try{const response=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=uk&lat='+lat+'&lon='+lon);if(response.ok)return {lat,lon,source,...reverseLabel(await response.json(),fallback)};}catch{}
  return {lat,lon,source,label:fallback};
}
async function roadDistanceKm(a: Coordinates, b: Coordinates): Promise<number> {
  const url = 'https://router.project-osrm.org/route/v1/driving/' + a.lon + ',' + a.lat + ';' + b.lon + ',' + b.lat + '?overview=false';
  const response = await fetch(url);
  if (!response.ok) throw Error('Не вдалося розрахувати відстань');
  const data = await response.json();
  if (!data.routes?.[0]) throw Error('Автомобільний маршрут не знайдено');
  return data.routes[0].distance / 1000;
}
function savedNav<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try { if (Platform.OS === 'web') { const v = window.localStorage.getItem('routeshare.nav.'+key) as T; if (allowed.includes(v)) return v; } } catch {}
  return fallback;
}
function saveNav(key: string, value: string) {
  try { if (Platform.OS === 'web') window.localStorage.setItem('routeshare.nav.'+key,value); } catch {}
}
export default function App() {
  const [mode, setMode] = useState<Mode>(()=>savedNav('mode',['passenger','driver','admin'],'passenger'));
  const [tab, setTab] = useState<Tab>(()=>savedNav('tab',['home','trips','messages','profile'],'home'));
  const modeTabs = useRef<Record<Mode, Tab>>({passenger:'home',driver:'home',admin:'home'});
  const switchMode = (next: Mode) => { if(next===mode)return; modeTabs.current[mode]=tab; setMode(next); setTab(modeTabs.current[next]); setMenuOpen(false); setAccountScreen('none'); };
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [mapTheme,setMapTheme]=useState<'light'|'dark'|'system'>(()=>savedNav('mapTheme',['light','dark','system'],'light'));
  const changeMapTheme=(value:'light'|'dark'|'system')=>{saveNav('mapTheme',value);setMapTheme(value);};
  useEffect(()=>{if(!menuOpen)setSettingsOpen(false);},[menuOpen]);
  const [adminSection, setAdminSection] = useState<'requests' | 'status' | 'logs' | 'finance'>(()=>savedNav('admin',['requests','status','logs','finance'],'requests'));
  useEffect(()=>{saveNav('mode',mode);saveNav('tab',tab);saveNav('admin',adminSection);},[mode,tab,adminSection]);
  const [testReadiness, setTestReadiness] = useState<TestReadiness | null>(null);
  const [readinessError, setReadinessError] = useState('');
  const refreshReadiness = async () => {
    try { setTestReadiness(await getTestReadiness()); setReadinessError(''); }
    catch(e) { setTestReadiness(null); setReadinessError(e instanceof Error ? e.message : 'API недоступний'); }
  };
  useEffect(() => { if (mode==='admin' && adminSection==='status') refreshReadiness(); }, [mode,adminSection]);
  const [financeJournal, setFinanceJournal] = useState<TestFinanceJournal | null>(null);
  const [financeError, setFinanceError] = useState('');
  const refreshFinance = async () => {
    try { setFinanceJournal(await getTestFinanceJournal()); setFinanceError(''); }
    catch (e) { setFinanceError(e instanceof Error ? e.message : 'Журнал недоступний'); }
  };
  useEffect(() => {
    if (mode==='admin' && adminSection==='finance') refreshFinance();
  }, [mode, adminSection]);

  const [profiles, setProfiles] = useState<TestProfile[]>(loadProfiles);
  const [activeProfileId, setActiveProfileId] = useState(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return '';
    return window.localStorage.getItem('routeshare.active-test-profile') || '';
  });
  const [accountScreen, setAccountScreen] = useState<'none' | 'register' | 'login'>('none');
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileGender, setProfileGender] = useState<'male' | 'female' | 'other'>('male');
  const [profileAvatar, setProfileAvatar] = useState('🙂');
  const activeProfile = profiles.find(p => p.id === activeProfileId);
  const selectProfile = (id: string) => {
    setActiveProfileId(id); setAccountScreen('none'); setMenuOpen(false);
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.localStorage.setItem('routeshare.active-test-profile', id);
  };
  const registerProfile = async () => {
    if (profileName.trim().length < 2 || !/^\\+?[0-9 ()-]{9,18}$/.test(profilePhone.trim())) {
      setNotice('Вкажи ім’я (від 2 символів) та номер телефону.'); return;
    }
    const profile: TestProfile = { id: testUuid(), name: profileName.trim(), phone: profilePhone.trim(), gender: profileGender, avatar: profileAvatar };
    const next = [...profiles, profile]; setProfiles(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    selectProfile(profile.id);
    try { await registerTestProfile(profile); setNotice('Тестовий акаунт створено: ' + profile.name); }
    catch (error) { setNotice('Профіль збережено локально. Сервер: ' + (error instanceof Error ? error.message : 'помилка')); }
  };
  const [design, setDesign] = useState<Design>(initialDesign);
  const changeDesign = (next: Design) => {
    setDesign(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('design', next);
      window.history.replaceState(null, '', url.toString());
      try { window.localStorage.setItem('routeshare-design', next); } catch {}
    }
  };
  const [driverView, setDriverView] = useState<'list' | 'map' | 'offer'>(()=>savedNav('driverView',['list','map'],'list'));
  useEffect(()=>{saveNav('driverView',driverView==='offer'?'list':driverView);},[driverView]);
  const [driverOffer, setDriverOffer] = useState<DriverOffer | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [notice, setNotice] = useState('');
  const [rate, setRate] = useState('15');
  const [fromPoint, setFromPoint] = useState<AddressSuggestion | null>(null);
  const [toPoint, setToPoint] = useState<AddressSuggestion | null>(null);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [addressHistory,setAddressHistory] = useState<AddressSuggestion[]>(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return [];
    try { const rows=JSON.parse(window.localStorage.getItem('rs-address-history:'+(activeProfileId||'guest'))||'[]'); return Array.isArray(rows)?rows:[]; } catch {return [];}
  });
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {const rows=JSON.parse(window.localStorage.getItem('rs-address-history:'+(activeProfileId||'guest'))||'[]');setAddressHistory(Array.isArray(rows)?rows:[]);}catch{setAddressHistory([]);}
  },[activeProfileId]);
  useEffect(()=>{
    let active=true;
    const enrich=async(point:AddressSuggestion|null,apply:(p:AddressSuggestion)=>void)=>{
      if(!point||point.district)return;
      const resolved=await readablePoint(point.lat,point.lon,point.source||'map');
      if(active&&resolved.district)apply({...point,district:resolved.district});
    };
    void enrich(fromPoint,setFromPoint);void enrich(toPoint,setToPoint);
    return ()=>{active=false;};
  },[fromPoint,toPoint]);
  const rememberAddress = (point: AddressSuggestion) => {
    if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return;
    setAddressHistory(prev => {
      const next=[point,...prev.filter(p=>p.label!==point.label)].slice(0,20);
      if (Platform.OS==='web' && typeof window!=='undefined') window.localStorage.setItem('rs-address-history:'+(activeProfileId||'guest'),JSON.stringify(next));
      return next;
    });
  };
  const [urgency,setUrgency] = useState<'now'|'flex'>('now');
  const [editingAddress, setEditingAddress] = useState<'from' | 'to' | null>(null);
  const [mapTarget, setMapTarget] = useState<'from' | 'to' | null>(null);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [routeBusy, setRouteBusy] = useState(false);
  const [passengerGpsMessage, setPassengerGpsMessage] = useState('');
  const [showPassengerRoute, setShowPassengerRoute] = useState(false);
  const usePassengerGps = () => {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.geolocation) { setPassengerGpsMessage('GPS недоступний'); return; }
    setPassengerGpsMessage('Визначаємо місце…');
    navigator.geolocation.getCurrentPosition(async p => {
      const point = await readablePoint(p.coords.latitude,p.coords.longitude,'gps');
      setFrom(point.label); setFromPoint(point); setPassengerGpsMessage('Місцеположення визначено');
    }, e => setPassengerGpsMessage('GPS недоступний: ' + e.message + '. Вкажи адресу вручну.'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 });
  };
  const [addressError, setAddressError] = useState('');
  const [testRequests, setTestRequests] = useState<TestPassengerRequest[]>([]);
  const [testWallet, setTestWallet] = useState<TestWallet | null>(null);
  const [topupAmount, setTopupAmount] = useState('200');
  const [testFare, setTestFare] = useState('100');
  const [walletBusy, setWalletBusy] = useState(false);
  const refreshWallet = async () => {
    if (!activeProfileId) { setTestWallet(null); return; }
    try { setTestWallet(await getTestWallet(activeProfileId)); } catch { setTestWallet(null); }
  };
  useEffect(() => { refreshWallet(); }, [activeProfileId, menuOpen]);
  const addVirtualFunds = async () => {
    if (!activeProfile) { setNotice('Спочатку вибери профіль.'); return; }
    const amount = Number(topupAmount.replace(',', '.'));
    if (!Number.isFinite(amount) || amount < 1 || amount > 10000) { setNotice('Сума: 1–10000 грн.'); return; }
    setWalletBusy(true);
    try {
      await registerTestProfile(activeProfile);
      await topupTestWallet(activeProfile.id, amount);
      await refreshWallet();
      setNotice('Віртуальний баланс поповнено на ' + amount + ' грн.');
    } catch(e) { setNotice(e instanceof Error ? e.message : 'Помилка поповнення.'); }
    finally { setWalletBusy(false); }
  };
  const changeTestTrip = async (id: string, action: 'start' | 'complete') => {
    if (!activeProfile) { setNotice('Вибери профіль водія.'); return; }
    try {
      if (action === 'start') await startTestTrip(activeProfile.id, id);
      else {
        const fare = Number(testFare.replace(',', '.'));
        const result = await completeTestTrip(activeProfile.id, id, fare);
        setNotice('Розрахунок: ' + (result.fareMinor/100) + ' грн; водію ' + (result.driverNetMinor/100) + '; платформі ' + (result.platformFeeMinor/100) + '.');
      }
      await refreshTestRequests();
      await refreshWallet();
    } catch(e) { setNotice(e instanceof Error ? e.message : 'Не вдалося змінити стан поїздки.'); }
  };
  const [savingRequest, setSavingRequest] = useState(false);
  const [requestResult, setRequestResult] = useState<{ok: boolean; message: string} | null>(null);

  useEffect(() => {
    if (!editingAddress) { setSuggestions([]); return; }
    const query = editingAddress === 'from' ? from : to;
    if (query.trim().length < 2) { setSuggestions([]); return; }
    let active = true;
    const timer = setTimeout(() => { lookupAddresses(query).then(rows => { if (active) { setSuggestions(rows); setAddressError(rows.length ? '' : 'Адрес не знайдено. Спробуй назву вулиці без номера або обери точку на мапі.'); } }).catch(e => { if (active) setAddressError('Не вдалося завантажити адреси: ' + String(e.message || e)); }); }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [from, to, editingAddress]);
  useEffect(() => {
    if (!fromPoint || !toPoint) { setDistanceKm(null); return; }
    let active = true; setRouteBusy(true); setDistanceKm(null);
    roadDistanceKm(fromPoint, toPoint).then(km => { if (active) { setDistanceKm(km); setAddressError(''); } }).catch(e => { if (active) setAddressError(String(e.message || e)); }).finally(() => { if (active) setRouteBusy(false); });
    return () => { active = false; };
  }, [fromPoint, toPoint]);
  const [houseTarget, setHouseTarget] = useState<'from' | 'to' | null>(null);
  const [houseStreet, setHouseStreet] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [houseBusy, setHouseBusy] = useState(false);
  const confirmHouse = async () => {
    if (!houseTarget) return;
    setHouseBusy(true); setAddressError('');
    try {
      const selected=(await lookupAddresses(houseStreet)).find(p=>p.label===houseStreet);
      const result=await resolveOptionalHouse(houseStreet,houseNumber,selected);
      if (!result) { setAddressError('Вулицю не знайдено. Обери точку на мапі.'); return; }
      const exact=result.point;
      if (houseTarget === 'from') { setFrom(exact.label); setFromPoint(exact); }
      else { setTo(exact.label); setToPoint(exact); }
      if(result.approximate)setAddressError('Номер будинку не підтверджено. Точка орієнтовна.');
      rememberAddress(exact); setHouseTarget(null); setHouseNumber('');
    } catch (e) { setAddressError(e instanceof Error ? e.message : 'Помилка пошуку будинку'); }
    finally { setHouseBusy(false); }
  };
  const selectAddress = (point: AddressSuggestion) => {
    if (!point.houseNumber && !isAddressPlace(point.label) && editingAddress) {
      setHouseTarget(editingAddress); setHouseStreet(point.label); setHouseNumber('');
      if (editingAddress === 'from') { setFrom(point.label); setFromPoint(null); }
      else { setTo(point.label); setToPoint(null); }
    } else {
      rememberAddress(point);
      if (editingAddress === 'from') { setFrom(point.label); setFromPoint(point); }
      if (editingAddress === 'to') { setTo(point.label); setToPoint(point); }
    }
    setEditingAddress(null); setSuggestions([]);
  };
  const refreshTestRequests = async (showErrors = false) => {
    try {
      setTestRequests(await listTestPassengerRequests(activeProfileId || undefined));
    } catch (error) {
      if (showErrors) setNotice(error instanceof Error ? error.message : 'Не вдалося завантажити заявки.');
    }
  };

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const rows = await listTestPassengerRequests(activeProfileId || undefined);
        if (active) setTestRequests(rows);
      } catch {
        // Shared test mode is enabled on the API separately.
      }
    };
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [activeProfileId]);

  const createTestRequest = async () => {
    setRequestResult(null);
    if (!fromPoint || !toPoint || distanceKm === null) {
      setNotice('Вибери обидві адреси з підказок і дочекайся розрахунку відстані.');
      return;
    }
    if (!from.trim() || !to.trim()) {
      setNotice('Вкажи адреси посадки та висадки.');
      return;
    }
    const parsedRate = Number(rate.replace(',', '.'));
    if (!Number.isFinite(parsedRate) || parsedRate < 15) {
      setNotice('Тариф має бути не менше 15 грн/км.');
      return;
    }
    const departure = new Date();
    // Temporary API compatibility: requests are immediate; the time window is not user-selected.
    const departureEnd = new Date(departure.getTime() + 11 * 60 * 1000);
    setSavingRequest(true);
    try {
      if (!activeProfile) { setNotice('Спочатку створи тестовий профіль.'); setSavingRequest(false); return; }
      await registerTestProfile(activeProfile);
      const created = await createTestPassengerRequest({
        // The test API accepts text addresses, including GPS latitude and longitude.
        origin: from.trim(),
        destination: to.trim(),
        originPoint: {lat:fromPoint.lat,lon:fromPoint.lon},
        destinationPoint: {lat:toPoint.lat,lon:toPoint.lon},
        departureStart: departure.toISOString(),
        departureEnd: departureEnd.toISOString(),
        offeredRateUahPerKm: parsedRate,
      }, activeProfileId || undefined);
      await refreshTestRequests();
      setShowPassengerRoute(true);
      setRequestResult({ok: true, message: '✓ Заявку створено! № ' + created.id.slice(0, 8) + '. Йде пошук водія. Перевір її в «Тестові заявки».'});
      setNotice('Заявку створено. Йде пошук водія.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не вдалося створити заявку.';
      setRequestResult({ok: false, message: '✕ Заявку НЕ створено: ' + message + (message.includes('Shared test mode is disabled') ? ' У Render → Environment встанови TEST_MODE_ENABLED=true та перезапусти API.' : '')});
      setNotice('Помилка створення заявки — дивись повідомлення під кнопкою.');
    } finally {
      setSavingRequest(false);
    }
  };

  const acceptTestRequest = async (id: string) => {
    if (!activeProfile) { setNotice('Створи або вибери тестовий профіль водія.'); return; }
    try {
      await registerTestProfile(activeProfile);
      await acceptTestPassengerRequest(id, activeProfile.id);
      await refreshTestRequests();
      setNotice('Тестову заявку прийнято водієм ' + activeProfile.name);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Не вдалося прийняти заявку.');
    }
  };

  const releaseTestRequest = async (id: string) => {
    if (!activeProfile) { setNotice('Вибери профіль водія.'); return; }
    try {
      await releaseTestPassengerRequest(id, activeProfile.id);
      await refreshTestRequests();
      setNotice('Прийняття скасовано без штрафу. Заявка знову доступна.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Час безкоштовного скасування минув.'); }
  };

  const cancelTestRequest = async (id: string) => {
    try {
      await cancelTestPassengerRequest(id, activeProfileId || undefined);
      await refreshTestRequests();
      setNotice('Тестову заявку скасовано.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Не вдалося скасувати заявку.');
    }
  };

  const [adminArchive,setAdminArchive]=useState(false);
  const adminRows=testRequests.filter(r=>adminArchive?(r.status==='completed'||r.status==='cancelled'):(r.status!=='completed'&&r.status!=='cancelled'));
  const [adminDeleteError,setAdminDeleteError] = useState('');
  const adminDelete = async (ids: string[]) => {
    setAdminDeleteError('');
    if (Platform.OS === 'web' && !window.confirm('Видалити тестові заявки: ' + ids.length + '?')) return;
    try {
      for (const id of ids) await adminCancelTestPassengerRequest(id);
      setNotice('Тестові заявки видалено.');
    } catch (error) {
      setAdminDeleteError(error instanceof Error ? error.message : 'Не вдалося видалити заявку.');
    } finally { await refreshTestRequests(); }
  };

  const showNotice = (message: string) => setNotice(message);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={[styles.screen, design === 'new' && { backgroundColor: '#E9F0F6' }]}>
        <View style={{flexDirection:'row',gap:6,paddingHorizontal:9,paddingVertical:6,backgroundColor:'#202020',borderBottomWidth:1,borderBottomColor:'#294153',alignItems:'center'}}>
          <TouchableOpacity accessibilityLabel="Відкрити меню" onPress={()=>{setMenuOpen(v=>!v);setAccountScreen('none');}} style={{width:43,minHeight:42,alignItems:'center',justifyContent:'center',borderRadius:11,backgroundColor:'#2f2f2f'}}>
            <Text style={{color:'#E8F7FF',fontSize:23,fontWeight:'800'}}>☰</Text>
          </TouchableOpacity>
          {([['passenger','👤 Пасажир'],['driver','🚗 Водій'],['admin','🛡 Адмін']] as const).map(([key,label])=>(
            <TouchableOpacity key={key} accessibilityLabel={'Режим '+label} onPress={()=>switchMode(key)} style={{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:7,paddingHorizontal:2,borderRadius:8,backgroundColor:mode===key?'#D1D5DB':'#23384A',borderWidth:1,borderColor:mode===key?'#E5E7EB':'#345066'}}>
              <Text numberOfLines={1} style={{fontSize:11,fontWeight:'800',color:mode===key?'#172331':'#D3E1EB'}}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {menuOpen && <View style={{ flex:1, backgroundColor: '#202020', padding: 18, gap: 16, borderTopWidth: 1, borderTopColor: '#284253' }}>
          <TouchableOpacity onPress={()=>setSettingsOpen(v=>!v)} style={{padding:12,borderRadius:9,backgroundColor:'#3a3a3a'}}><Text style={{color:'#FFFFFF',fontWeight:'800'}}>⚙ Налаштування {settingsOpen?'▴':'▾'}</Text></TouchableOpacity>
          {settingsOpen && <View style={{gap:9,padding:12,backgroundColor:'#2e2e2e',borderRadius:10}}>
            <Text style={{color:'#FFFFFF',fontWeight:'800'}}>Оформлення карти</Text>
            {([['light','Світла'],['dark','Темна'],['system','Системна']] as const).map(([value,label])=><TouchableOpacity key={value} onPress={()=>changeMapTheme(value)} style={{padding:10,borderRadius:8,backgroundColor:mapTheme===value?'#D1D5DB':'#263F53'}}><Text style={{color:mapTheme===value?'#172331':'#FFFFFF'}}>{mapTheme===value?'●':'○'}  {label}</Text></TouchableOpacity>)}
            <Text style={{color:'#AFC8D6',fontSize:11}}>Застосовується до нової векторної карти.</Text>
          </View>}
          {!settingsOpen && mode!=='admin' && <View style={{backgroundColor:'#2e2e2e',padding:12,borderRadius:12,gap:8}}>
            <Text style={{color:'#FFFFFF',fontWeight:'900'}}>💳 {mode==='passenger'?'Баланс пасажира':'Баланс водія'} · ТЕСТ</Text>
            <Text style={{color:'#52E2AD',fontWeight:'900',fontSize:23}}>{testWallet ? ((Number(testWallet.accounts.find(a=>a.kind===(mode==='passenger'?'passenger':'driver'))?.balance||0))/100).toFixed(2) : '—'} грн</Text>
            <Text style={{color:'#AFC8D6',fontSize:11}}>Лише віртуальні кошти. Жодних реальних платежів.</Text>
            {mode==='passenger' && <View style={{flexDirection:'row',gap:7,alignItems:'center'}}>
              <TextInput value={topupAmount} onChangeText={setTopupAmount} keyboardType="decimal-pad" placeholder="Сума, грн" placeholderTextColor="#8196A4" style={{color:'#FFFFFF',backgroundColor:'#1d1d1d',padding:9,borderRadius:8,flex:1}}/>
              <TouchableOpacity disabled={walletBusy} onPress={addVirtualFunds} style={{backgroundColor:'#55575B',padding:11,borderRadius:8}}><Text style={{color:'#FFFFFF',fontWeight:'800'}}>Поповнити</Text></TouchableOpacity>
            </View>}
            <TouchableOpacity onPress={refreshWallet}><Text style={{color:'#9BCFF1',fontSize:12}}>Оновити баланс</Text></TouchableOpacity>
            {testWallet?.transactions.slice(0,5).map(t=><Text key={t.id} style={{color:'#B9CCD7',fontSize:11}}>{t.kind==='topup'?'Поповнення':'Поїздка'} · {(Number(t.amountMinor)/100).toFixed(2)} грн · {new Date(t.createdAt).toLocaleString('uk-UA')}</Text>)}
          </View>}
          <Text style={{ color: '#AFC8D6', fontWeight: '700', fontSize: 12 }}>ОФОРМЛЕННЯ</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}><TouchableOpacity onPress={() => changeDesign('classic')} style={{ padding: 10, borderRadius: 8, borderWidth: 1, borderColor: design === 'classic' ? '#34D97B' : '#54677C' }}><Text style={{ color: '#FFFFFF' }}>Класичний {design === 'classic' ? '✓' : ''}</Text></TouchableOpacity><TouchableOpacity onPress={() => changeDesign('new')} style={{ padding: 10, borderRadius: 8, borderWidth: 1, borderColor: design === 'new' ? '#34D97B' : '#54677C' }}><Text style={{ color: '#FFFFFF' }}>Новий {design === 'new' ? '✓' : ''}</Text></TouchableOpacity></View>
          <View style={{ padding: 8, borderRadius: 9, backgroundColor: '#3a3a3a', gap: 8 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>{activeProfile ? activeProfile.avatar + ' ' + activeProfile.name : 'Гість · тестовий режим'}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity onPress={() => { setAccountScreen('register'); setMenuOpen(false); }}><Text style={{ color: '#66C9BC', fontWeight: '800' }}>Реєстрація</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => { setAccountScreen('login'); setMenuOpen(false); }}><Text style={{ color: '#66C9BC', fontWeight: '800' }}>Вхід</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => selectProfile('')}><Text style={{ color: '#DFA4AB', fontWeight: '800' }}>Вихід</Text></TouchableOpacity>
            </View>
          </View>
          <TouchableOpacity onPress={()=>setMenuOpen(false)} style={{alignSelf:'flex-start',padding:11,borderRadius:10,backgroundColor:'#353535'}}><Text style={{color:'#FFFFFF',fontWeight:'800'}}>← Повернутися</Text></TouchableOpacity>
        </View>}


        {!menuOpen && accountScreen !== 'none' && <View style={{ padding: 15, backgroundColor: '#292929', gap: 11, borderBottomWidth: 1, borderColor: '#3C5C70' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900' }}>{accountScreen === 'register' ? 'Новий тестовий пасажир' : 'Вхід у тестовий профіль'}</Text>
          <Text style={{ color: '#B9CEDA', fontSize: 12 }}>Профілі зберігаються лише на цьому пристрої. Без паролів та SMS. Не використовуй реальні персональні дані.</Text>
          {accountScreen === 'register' ? <>
            <TextInput value={profileName} onChangeText={setProfileName} placeholder="Ім’я" placeholderTextColor="#92A8B8" style={{ backgroundColor: '#3f3f3f', color: '#FFFFFF', padding: 12, borderRadius: 8 }} />
            <TextInput value={profilePhone} onChangeText={setProfilePhone} placeholder="Телефон (тестовий)" placeholderTextColor="#92A8B8" keyboardType="phone-pad" style={{ backgroundColor: '#3f3f3f', color: '#FFFFFF', padding: 12, borderRadius: 8 }} />
            <View style={{ flexDirection: 'row', gap: 9 }}>{([['male','Чоловік'],['female','Жінка'],['other','Інше']] as const).map(([v,l]) => <TouchableOpacity key={v} onPress={() => setProfileGender(v)} style={{ padding: 9, borderWidth: 1, borderColor: profileGender === v ? '#64C7BC' : '#698095', borderRadius: 8 }}><Text style={{ color: '#FFFFFF' }}>{l}</Text></TouchableOpacity>)}</View>
            <View style={{ flexDirection: 'row', gap: 14 }}>{['🙂','😎','👩','👨','🧑','🚴'].map(v => <TouchableOpacity key={v} onPress={() => setProfileAvatar(v)} style={{ padding: 5, borderWidth: profileAvatar === v ? 2 : 0, borderColor: '#64C7BC' }}><Text style={{ fontSize: 25 }}>{v}</Text></TouchableOpacity>)}</View>
            <TouchableOpacity onPress={registerProfile} style={{ padding: 13, backgroundColor: '#55575B', borderRadius: 8 }}><Text style={{ color: '#FFFFFF', fontWeight: '900' }}>Створити профіль</Text></TouchableOpacity>
          </> : profiles.length ? profiles.map(p => <TouchableOpacity key={p.id} onPress={() => selectProfile(p.id)} style={{ padding: 12, backgroundColor: '#3f3f3f', borderRadius: 9 }}><Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{p.avatar} {p.name} · {p.phone}</Text></TouchableOpacity>) : <Text style={{ color: '#FFFFFF' }}>Спочатку зареєструй тестового пасажира.</Text>}
          <TouchableOpacity onPress={() => setAccountScreen('none')}><Text style={{ color: '#D6E5F0' }}>Закрити</Text></TouchableOpacity>
        </View>}
        {!menuOpen && <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {tab === 'home' && mode === 'passenger' && (
            <>
              <View style={{backgroundColor:'#191919',borderRadius:10,padding:5,marginBottom:3,borderWidth:1,borderColor:'#2A4050'}}>
                <View style={{flexDirection:'row',alignItems:'center',gap:8,marginBottom:4}}>
                  <Text style={{color:'#48BFA5',fontSize:16}}>●</Text>
                  <TextInput value={from} onChangeText={v=>{setFrom(v);setFromPoint(null);setEditingAddress('from');setShowPassengerRoute(false);}} onFocus={()=>setEditingAddress('from')} placeholder="Початок маршруту" placeholderTextColor="#8899A8" style={{flex:1,minWidth:0,color:'#FFFFFF',fontSize:14,paddingVertical:3}}/>
                  {houseTarget === 'from' && <View style={{width:85,flexDirection:'row',alignItems:'center',gap:3,borderBottomWidth:1,borderBottomColor:'#48BEA2'}}><TextInput autoFocus value={houseNumber} onChangeText={setHouseNumber} onSubmitEditing={confirmHouse} placeholder="№ дому" placeholderTextColor="#A0ADBA" style={{flex:1,minWidth:0,color:'#FFFFFF',fontSize:14,paddingVertical:7}}/><TouchableOpacity onPress={confirmHouse} disabled={houseBusy}><Text style={{color:'#48BFA5',fontSize:18}}>✓</Text></TouchableOpacity></View>}
                  {!!from && <TouchableOpacity onPress={()=>{setFrom('');setFromPoint(null);setEditingAddress('from');}}><Text style={{color:'#DDE8F2',fontSize:23}}>×</Text></TouchableOpacity>}
                  <TouchableOpacity onPress={()=>{setMapTarget('from');setEditingAddress(null);}} style={{padding:2}}><Text style={{color:'#4ABFA8',fontSize:20}}>⌖</Text></TouchableOpacity>
                </View>
                {!!fromPoint?.district && <Text style={{color:'#8CA7B7',fontSize:10,lineHeight:11,marginLeft:24}}>{fromPoint.district}</Text>}
                <View style={{height:1,backgroundColor:'#3f3f3f',marginLeft:26}}/>
                <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
                  <Text style={{color:'#D77B88',fontSize:16}}>●</Text>
                  <TextInput value={to} onChangeText={v=>{setTo(v);setToPoint(null);setEditingAddress('to');setShowPassengerRoute(false);}} onFocus={()=>setEditingAddress('to')} placeholder="Кінець маршруту" placeholderTextColor="#8899A8" style={{flex:1,color:'#FFFFFF',fontSize:14,paddingVertical:3}}/>
                  {houseTarget === 'to' && <View style={{width:85,flexDirection:'row',alignItems:'center',gap:3,borderBottomWidth:1,borderBottomColor:'#48BEA2'}}><TextInput autoFocus value={houseNumber} onChangeText={setHouseNumber} onSubmitEditing={confirmHouse} placeholder="№ дому" placeholderTextColor="#A0ADBA" style={{flex:1,minWidth:0,color:'#FFFFFF',fontSize:14,paddingVertical:7}}/><TouchableOpacity onPress={confirmHouse} disabled={houseBusy||!houseNumber.trim()}><Text style={{color:'#48BFA5',fontSize:18}}>✓</Text></TouchableOpacity></View>}
                  {!!to && <TouchableOpacity onPress={()=>{setTo('');setToPoint(null);setEditingAddress('to');}}><Text style={{color:'#DDE8F2',fontSize:23}}>×</Text></TouchableOpacity>}
                  <TouchableOpacity onPress={()=>{setMapTarget('to');setEditingAddress(null);}} style={{padding:2}}><Text style={{color:'#4ABFA8',fontSize:20}}>⌖</Text></TouchableOpacity>
                </View>
                {!!toPoint?.district && <Text style={{color:'#8CA7B7',fontSize:10,lineHeight:11,marginLeft:24}}>{toPoint.district}</Text>}
              </View>
              {editingAddress && (editingAddress==='from'?from:to).trim().length<2 && addressHistory.length>0 && <View style={{backgroundColor:'#272727',borderRadius:10,paddingHorizontal:10,marginBottom:8}}>
                <Text style={{color:'#89A7B5',fontSize:11,marginTop:8}}>НЕДАВНІ АДРЕСИ</Text>
                {addressHistory.slice(0,6).map((item,i)=><TouchableOpacity key={i} onPress={()=>{rememberAddress(item);if(editingAddress==='from'){setFrom(item.label);setFromPoint(item);}else{setTo(item.label);setToPoint(item);}setEditingAddress(null);}} style={{paddingVertical:11,borderBottomWidth:1,borderBottomColor:'#324452'}}><Text numberOfLines={2} style={{color:'#F3F8FB',fontSize:14}}>◷  {item.label}</Text>{!!item.district&&<Text numberOfLines={1} style={{fontSize:10,color:'#A3A3A3'}}>{item.district}</Text>}</TouchableOpacity>)}
              </View>}
              {editingAddress && suggestions.length>0 && <View style={{backgroundColor:'#272727',borderRadius:10,paddingHorizontal:10,marginBottom:8}}>
                {suggestions.slice(0,8).map((item,i)=><TouchableOpacity key={i} onPress={()=>selectAddress(item)} style={{paddingVertical:11,borderBottomWidth:1,borderBottomColor:'#324452'}}><Text numberOfLines={2} style={{color:'#FFFFFF',fontSize:14}}>⌖  {item.label}</Text>{!!item.district&&<Text numberOfLines={1} style={{fontSize:10,lineHeight:11,color:'#A3A3A3'}}>{item.district}</Text>}</TouchableOpacity>)}
              </View>}
              <View style={{paddingHorizontal:4}}>


                  {mapTarget && <MapPointPicker initial={mapTarget === 'from' ? fromPoint : toPoint} onCancel={() => setMapTarget(null)} onConfirm={p => { if(mapTarget === 'from'){setFrom(p.label);setFromPoint(p);} else {setTo(p.label);setToPoint(p);}setMapTarget(null);setHouseTarget(null);setShowPassengerRoute(false); }} />}
                  {!!addressError && <Text style={{ color: '#D3B29B', fontSize: 12, marginBottom: 8 }}>{addressError}</Text>}
                  {(fromPoint || toPoint) && <>
                    
                    <RouteMapPreview detail compact routes={[{stops: fromPoint && toPoint ? [toMapPoint(fromPoint),toMapPoint(toPoint)] : [toMapPoint((fromPoint||toPoint)!),toMapPoint((fromPoint||toPoint)!)],kind:'passenger',color:'#00DB79'}]} onLongPress={async(lat,lon)=>{
                      const reference={lat,lon};
                      const d=(p:Coordinates|null)=>p?Math.hypot((p.lat-lat)*111000,(p.lon-lon)*71000):Infinity;
                      const target=!fromPoint?'from':!toPoint?'to':d(fromPoint)<=d(toPoint)?'from':'to';
                      let label='Адресу не визначено'; let district='';
                      try{const response=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=uk&lat='+lat+'&lon='+lon);if(response.ok){const data=await response.json();const formatted=reverseLabel(data,label);label=formatted.label;district=formatted.district;}}catch{}
                      const point:AddressSuggestion={...reference,label,district,source:'map'};
                      if(target==='from'){setFrom(label);setFromPoint(point);}else{setTo(label);setToPoint(point);}
                      setShowPassengerRoute(false);
                    }} />
                  </>}
                  <Text style={{color:'#A9C3CE',fontSize:11,marginVertical:1}}>{routeBusy?'Розрахунок маршруту…':distanceKm===null?'Вибери обидві точки':distanceKm.toFixed(1)+' км · ≈ '+Math.round(distanceKm/25*60)+' хв (без заторів)'}</Text>
                  <View style={{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:2}}>
                    <Text style={{flex:1,color:'#00F17C',fontWeight:'900',fontSize:24}}>{distanceKm===null?'—':Math.ceil(distanceKm*Math.max(15,Number(rate.replace(',','.'))||15))+' ₴'}</Text>
                    {[0,10,20,30,50].map(p=><TouchableOpacity key={p} onPress={()=>setRate(String(15*(100+p)/100))} style={{padding:7,borderRadius:7,backgroundColor:Math.abs(Number(rate)-15*(100+p)/100)<0.01?'#66686B':'#393B3E'}}><Text style={{color:'#FFFFFF',fontWeight:'800',fontSize:12}}>{p?'+'+p+'%':'0%'}</Text></TouchableOpacity>)}
                  </View>
                  {requestResult && <View style={{ marginTop: 12, padding: 12, borderRadius: 8, backgroundColor: requestResult.ok ? '#14563C' : '#692C36', borderWidth: 1, borderColor: requestResult.ok ? '#39D58A' : '#FF7883' }}><Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>{requestResult.message}</Text></View>}
                  {!fromPoint || !toPoint ? <Text style={{ color: '#F3DFA3', marginTop: 8, fontSize: 12 }}>Для створення вибери обидві адреси саме зі списку підказок.</Text> : null}
                </View>

            </>
          )}

          {tab === 'home' && <View style={{display:mode==='driver'?'flex':'none'}}><View style={{paddingHorizontal:10,paddingTop:8,gap:5}}>
            {testRequests.filter(r=>(r.status==='accepted'||r.status==='in_trip') && r.acceptedByMe).slice(0,5).map(r=><View key={'accepted-'+r.id} style={{backgroundColor:'#333333',padding:10,borderRadius:10,gap:5}}>
              <Text style={{color:'#FFFFFF',fontSize:12}}>Прийнята заявка: {r.origin} → {r.destination}</Text>
              <Text style={{color:'#A9D9CF',fontSize:11}}>Водій: {r.driverUserId?.slice(0,8)} · Прийнято {r.acceptedAt ? new Date(r.acceptedAt).toLocaleTimeString('uk-UA') : '—'}</Text>
              {r.status==='accepted' && <TouchableOpacity onPress={()=>changeTestTrip(r.id,'start')} style={{padding:8,backgroundColor:'#616161',borderRadius:7}}><Text style={{color:'#FFFFFF',fontWeight:'800'}}>Пасажир сів · Почати поїздку</Text></TouchableOpacity>}
              {r.status==='in_trip' && <View style={{gap:6}}>
                <Text style={{color:'#FFFFFF',fontSize:12}}>Тестова вартість, грн (введи вручну)</Text>
                <TextInput value={testFare} onChangeText={setTestFare} keyboardType="decimal-pad" style={{color:'#FFFFFF',backgroundColor:'#1d1d1d',padding:8,borderRadius:7}}/>
                <TouchableOpacity onPress={()=>changeTestTrip(r.id,'complete')} style={{padding:9,backgroundColor:'#616161',borderRadius:7}}><Text style={{color:'#FFFFFF',fontWeight:'800'}}>Завершити · Розподілити суму</Text></TouchableOpacity>
              </View>}
              {r.status==='accepted' && r.acceptedAt && Date.now()-new Date(r.acceptedAt).getTime()<10000 && <TouchableOpacity onPress={()=>releaseTestRequest(r.id)} style={{padding:8,backgroundColor:'#75513C',borderRadius:7}}><Text style={{color:'#FFFFFF',fontWeight:'800'}}>Скасувати без штрафу (10 с)</Text></TouchableOpacity>}
            </View>)}
          </View><DriverOfferList liveRequests={testRequests.filter(r=>r.status==='searching')} onRefresh={() => refreshTestRequests(true)} design={design} view={driverView} selectedOffer={driverOffer} onSelectOffer={(offer) => { setDriverOffer(offer); setDriverView('offer'); }} onBack={() => { setDriverOffer(null); setDriverView('list'); }} /></View>}

          {tab === 'home' && mode === 'admin' && (
            <View style={{gap:10}}>
              <Text style={styles.pageTitle}>Адмін · Тестування</Text>
              <View style={{flexDirection:'row',gap:5}}>
                {([['requests','Маршрути'],['status','Статуси'],['logs','Логи'],['finance','Фінанси']] as const).map(([key,label])=><TouchableOpacity key={key} onPress={()=>{setAdminSection(key);if(key==='requests')refreshTestRequests(true);}} style={{flex:1,paddingVertical:10,borderRadius:9,alignItems:'center',backgroundColor:adminSection===key?'#145C46':'#243B4B',borderWidth:1,borderColor:adminSection===key?'#35D99B':'#345368'}}><Text style={{color:'#FFFFFF',fontWeight:'800',fontSize:12}}>{label}</Text></TouchableOpacity>)}
              </View>
              {adminSection==='requests' && <>
                {!!adminDeleteError && <Text style={{color:'#FF9292',fontWeight:'700'}}>{adminDeleteError}</Text>}
                <DriverOfferList key="admin-seed" adminTools liveRequests={[]} onRefresh={()=>refreshTestRequests(true)} design={design} view="list" selectedOffer={null} onSelectOffer={()=>{}} onBack={()=>{}}/>
                <Text style={{color:'#49E5A2',fontWeight:'900',fontSize:16}}>Маршрутів: {adminRows.length}</Text>
                <View style={{flexDirection:'row',gap:8}}>{[false,true].map(v=><TouchableOpacity key={String(v)} onPress={()=>setAdminArchive(v)} style={{flex:1,padding:10,backgroundColor:adminArchive===v?'#BFC1C4':'#393B3E',borderRadius:8}}><Text style={{color:'#FFFFFF',textAlign:'center'}}>{v?'Закриті':'Активні'}</Text></TouchableOpacity>)}</View>
                {adminRows.length===0?<View style={styles.emptyCard}><Text style={styles.emptyTitle}>Заявок поки немає</Text><Text style={styles.emptyText}>Створи маршрут у режимі пасажира.</Text></View>:<ScrollView horizontal><View style={{minWidth:680}}><View style={{flexDirection:'row',backgroundColor:'#414141',padding:6}}>{['ID','Посадка','Висадка','Час','Статус',''].map((v,i)=><Text key={i} style={{color:'#FFFFFF',width:[75,190,190,95,95,35][i],fontSize:12,fontWeight:'700'}}>{v}</Text>)}</View>{adminRows.map(r=><View key={r.id} style={{flexDirection:'row',padding:6,borderBottomWidth:1,borderColor:'#344454',alignItems:'center'}}>{[r.id.slice(0,8),r.origin,r.destination,new Date(r.departureStart).toLocaleTimeString('uk-UA'),r.status].map((v,i)=><Text key={i} style={{color:'#E2E8F0',width:[75,190,190,95,95][i],fontSize:12}}>{v}</Text>)}{!adminArchive&&<TouchableOpacity onPress={()=>adminDelete([r.id])}><Text style={{color:'#FF9EAD',fontSize:17}}>×</Text></TouchableOpacity>}</View>)}</View></ScrollView>}
                {!adminArchive && adminRows.length>0 && <TouchableOpacity style={styles.cancelRequestButton} onPress={()=>adminDelete(adminRows.map(r=>r.id))}><Text style={styles.cancelRequestText}>Видалити всі активні заявки</Text></TouchableOpacity>}
                <TouchableOpacity style={styles.secondaryButton} onPress={()=>refreshTestRequests(true)}><Text style={styles.secondaryButtonText}>Оновити зараз</Text></TouchableOpacity>
              </>}
              {adminSection==='status' && <>
                <Text style={styles.pageSubtitle}>Поточні стани, які реально повертає тестовий API</Text>
                <View style={{padding:15,borderRadius:12,backgroundColor:'#323232',gap:9}}>
                  <Text style={{color:'#FFFFFF',fontWeight:'800'}}>Заявки у пошуку: {testRequests.filter(x=>x.status==='searching').length}</Text>
                  <Text style={{color:'#FFFFFF',fontWeight:'800'}}>Готовність тестової бази</Text>
                  <Text style={{color:testReadiness?.ready?'#72C9BC':'#D3B5A2',fontWeight:'800'}}>{testReadiness ? (testReadiness.ready?'✓ Міграції застосовано':'⚠ Не всі міграції застосовано') : 'Не перевірено'}</Text>
                  {testReadiness?.missing.map(v=><Text key={v} style={{color:'#D3B5A2',fontSize:12}}>Бракує: {v}</Text>)}
                  {!!readinessError && <Text style={{color:'#D3B5A2',fontSize:12}}>API: {readinessError}</Text>}
                  <TouchableOpacity onPress={refreshReadiness} style={{padding:8,backgroundColor:'#3e3e3e',borderRadius:8,alignSelf:'flex-start'}}><Text style={{color:'#FFFFFF'}}>Перевірити зараз</Text></TouchableOpacity>
                  <Text style={{color:'#A8C0CF',fontSize:12}}>Перевірка міграцій не замінює наскрізний тест платежів. GPS і резервування маршрутів ще не підключені.</Text>
                </View>
              </>}
              {adminSection==='finance' && <View style={{gap:9}}>
                <Text style={{color:'#FFFFFF',fontWeight:'900',fontSize:17}}>Віртуальний фінансовий журнал</Text>
                <Text style={{color:'#B3C8D5',fontSize:12}}>Тільки тестові кошти · Комісія 10% · Суми у гривнях</Text>
                <TouchableOpacity onPress={refreshFinance} style={{padding:9,backgroundColor:'#3e3e3e',borderRadius:9,alignSelf:'flex-start'}}><Text style={{color:'#FFFFFF',fontWeight:'800'}}>Оновити журнал</Text></TouchableOpacity>
                {!!financeError && <Text style={{color:'#F2B3A5'}}>{financeError}</Text>}
                {financeJournal && <View style={{padding:12,backgroundColor:'#292929',borderRadius:10,gap:6}}>
                  <Text style={{color:'#FFFFFF',fontWeight:'800'}}>Залишки за типами рахунків</Text>
                  {financeJournal.balances.map(b=><Text key={b.kind} style={{color:'#BDE3D5'}}>{b.kind}: {(Number(b.balance)/100).toFixed(2)} грн</Text>)}
                  <Text style={{color:'#FFFFFF',fontWeight:'800'}}>Операцій: {financeJournal.transactions.length} (останні 100)</Text>
                </View>}
                {financeJournal?.transactions.map(t=>{
                  const balanced=Number(t.journalNetMinor)===0;
                  const fare=Number(t.amountMinor)/100;
                  return <View key={t.id} style={{padding:12,backgroundColor:'#323232',borderRadius:10,gap:5,borderLeftWidth:3,borderLeftColor:balanced?'#45D69C':'#F18B76'}}>
                    <Text style={{color:'#FFFFFF',fontWeight:'900'}}>{t.kind==='topup'?'Поповнення':'Розрахунок поїздки'} · {fare.toFixed(2)} грн</Text>
                    <Text style={{color:'#A8C0CF',fontSize:11}}>{new Date(t.createdAt).toLocaleString('uk-UA')} · {t.requestId ? 'Заявка '+t.requestId.slice(0,8) : 'Без заявки'} · {t.entryCount} проводки</Text>
                    <Text style={{color:'#D3E4ED',fontSize:12}}>Пасажири: {(Number(t.passengerDeltaMinor)/100).toFixed(2)} · Водії: {(Number(t.driverDeltaMinor)/100).toFixed(2)} · Платформа: {(Number(t.platformDeltaMinor)/100).toFixed(2)}</Text>
                    <Text style={{color:'#B2C6D1',fontSize:11}}>Тестове джерело: {(Number(t.sourceDeltaMinor)/100).toFixed(2)} грн</Text>
                    <Text style={{color:balanced?'#72C9BC':'#FF9D8C',fontWeight:'800'}}>{balanced?'✓ Проводки збалансовані':'⚠ Помилка балансу проводок: '+t.journalNetMinor+' коп.'}</Text>
                  </View>;
                })}
                {financeJournal?.transactions.length===0 && <Text style={{color:'#A8C0CF'}}>Поки немає тестових фінансових операцій.</Text>}
              </View>}
              {adminSection==='logs' && <View style={{padding:15,borderRadius:12,backgroundColor:'#323232',gap:9}}>
                <Text style={{color:'#FFFFFF',fontWeight:'800'}}>Журнал подій</Text>
                <Text style={{color:'#A8C0CF',fontSize:12}}>Серверний журнал ще не підключено. Тут будуть події створення й скасування заявки, резервування маршрутів, прийняття, прибуття, очікування, неявки, компенсацій, втрати зв’язку та помилок.</Text>
                <Text style={{color:'#EFCB81',fontSize:11}}>Не показуємо вигадані записи: журнал з’явиться після підключення API подій.</Text>
              </View>}
            </View>
          )}

          {tab === 'trips' && mode === 'admin' && (
            <>
              <Text style={styles.pageTitle}>Тестові заявки</Text>
              <Text style={styles.pageSubtitle}>Спільний список з усіх пристроїв · автооновлення кожні 5 секунд</Text>
              {testRequests.length === 0
                ? <View style={styles.emptyCard}><Text style={styles.emptyIcon}>🛣️</Text><Text style={styles.emptyTitle}>Заявок поки немає</Text><Text style={styles.emptyText}>Перемкнись у режим пасажира та створи декілька маршрутів.</Text></View>
                : testRequests.map((request) => <TestRequestCard key={request.id} request={request} onCancel={cancelTestRequest} />)}
              <TouchableOpacity style={styles.secondaryButton} onPress={() => refreshTestRequests(true)}><Text style={styles.secondaryButtonText}>Оновити зараз</Text></TouchableOpacity>
            </>
          )}

          {tab === 'messages' && (
            <View style={styles.emptyCard}><Text style={styles.emptyIcon}>💬</Text><Text style={styles.pageTitle}>Повідомлення</Text><Text style={styles.emptyText}>Чат із водієм або пасажиром з’явиться після створення першої заявки.</Text></View>
          )}

          {tab === 'profile' && (
            <View style={styles.profileCard}>
              <View style={styles.profileAvatar}><Text style={styles.profileAvatarText}>С</Text></View>
              <Text style={styles.profileName}>{activeProfile?.name || 'Тестовий користувач'}</Text>
              <Text style={styles.profilePhone}>{activeProfile?.phone || 'Демо-режим'} · без підтвердження номера</Text>
              <View style={styles.profileDivider} />
              <Text style={styles.profileHint}>Профіль, контакти та підтвердження телефону налаштуємо окремо перед запуском реальних поїздок.</Text>
              <View style={styles.demoTag}><Text style={styles.demoTagText}>DEVELOPMENT PREVIEW</Text></View>
            </View>
          )}

          {!!notice && <TouchableOpacity style={styles.notice} onPress={() => setNotice('')}><Text style={styles.noticeText}>{notice}</Text><Text style={styles.noticeClose}>×</Text></TouchableOpacity>}

        </ScrollView>}

        {!menuOpen && tab==='home' && mode==='passenger' && <View style={{flexDirection:'row',gap:7,paddingHorizontal:9,paddingBottom:7}}><TouchableOpacity style={[styles.primaryButton,{flex:1,marginTop:0,backgroundColor:'#BFC1C4'}]} disabled={savingRequest||distanceKm===null||routeBusy} onPress={createTestRequest}><Text style={[styles.primaryButtonText,{color:'#202124'}]}>{savingRequest?'Зберігаємо…':'Замовити'}</Text></TouchableOpacity><TouchableOpacity onPress={()=>setUrgency(v=>v==='now'?'flex':'now')} style={{width:50,alignItems:'center',justifyContent:'center',backgroundColor:urgency==='now'?'#BFC1C4':'#393B3E',borderRadius:10}}><Text style={{color:'#FFFFFF',fontSize:25}}>◷</Text></TouchableOpacity></View>}
        {!menuOpen && tab === 'home' && mode === 'driver' && <View style={{flexDirection:'row',marginHorizontal:7,marginBottom:5,padding:2,gap:3,backgroundColor:'#181818',borderRadius:13,borderWidth:1,borderColor:'#273A4B'}}>
          {([['list','Список'],['map','Карта'],['offer','Заявка']] as const).map(([key,label])=>(
            <TouchableOpacity key={key} onPress={()=>{setDriverView(key);if(key!=='offer')setDriverOffer(null);}} style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingVertical:4,borderRadius:10,backgroundColor:driverView===key?'#D1D5DB':'transparent',borderWidth:1,borderColor:driverView===key?'#E5E7EB':'transparent'}}>
              <NavGraphic kind={key} active={driverView===key} design={design} />
              <Text style={{color:driverView===key?'#172331':'#A8BAC9',fontSize:12,fontWeight:driverView===key?'900':'700'}}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>}
      </View>
    </SafeAreaView>
  );
}


type DriverOffer = {
  id: string; color: string; amount: number; distance: number; minutes: number;
  pickupKm: number; finalKm: number; pickup: string; dropoff: string;
  mapStops: MapPoint[];
  passengers: { name: string; acceptance: number; noShow: number; km: number; fare: number; avatar: string; pickup?: string; dropoff?: string }[];
  live?: boolean;
  occupancy?: number[];
  approach?: MapPoint[];
  departure?: MapPoint[];
  stopNumbers?: number[]; stopKinds?: ('pickup'|'dropoff')[];
};
type MatchedRequest = {
  request: TestPassengerRequest;
  pickupKm: number;
  finalKm: number;
  passengerKm: number;
  fare: number;
  mapStops: MapPoint[];
};

// Exact precedence-constrained stop ordering over OSRM road distance/duration matrices.
async function buildCombinedOffers(candidates: MatchedRequest[], start: Coordinates, end: Coordinates, seats: number, pickupLimit: number, finalLimit: number): Promise<DriverOffer[]> {
  const pool=candidates.slice(0,8);
  if(pool.length<2)return [];
  const points:Coordinates[]=[start,end,...pool.flatMap(c=>[{lon:c.mapStops[0][0],lat:c.mapStops[0][1]},{lon:c.mapStops[1][0],lat:c.mapStops[1][1]}])];
  const coords=points.map(p=>p.lon+','+p.lat).join(';');
  const response=await fetch('https://router.project-osrm.org/table/v1/driving/'+coords+'?annotations=distance,duration');
  if(!response.ok)throw Error('OSRM matrix HTTP '+response.status);
  const matrix=await response.json();
  if(matrix.code!=='Ok'||!matrix.distances||!matrix.durations)throw Error('Матриця доріг недоступна');
  const dist:number[][]=matrix.distances.map((r:number[])=>r.map(v=>v===null?Infinity:v/1000));
  const duration:number[][]=matrix.durations.map((r:number[])=>r.map(v=>v===null?Infinity:v/60));
  const offers:DriverOffer[]=[];
  const max=Math.min(3,seats,pool.length);
  const solve=(ids:number[])=>{
    let best:{distance:number;minutes:number;order:number[]}|null=null;
    const countBits=(bits:number)=>{let n=0;while(bits){n+=bits&1;bits>>=1;}return n;};
    const visit=(at:number,picked:number,dropped:number,order:number[],km:number,mins:number)=>{
      if(best&&km>=best.distance)return;
      if(picked!==dropped && (countBits(picked)-countBits(dropped))>seats)return;
      if(dropped===(1<<ids.length)-1){
        const finish=dist[at][1];
        if(finish>finalLimit||!Number.isFinite(finish))return;
        const total=km+finish;
        if(!best||total<best.distance)best={distance:total,minutes:mins+duration[at][1],order:[...order]};
        return;
      }
      for(let k=0;k<ids.length;k++){
        const bit=1<<k;
        if(!(picked&bit)){
          if(countBits(picked)-countBits(dropped)>=seats)continue;
          const node=2+ids[k]*2;
          const leg=dist[at][node];
          if(!Number.isFinite(leg))continue;
          // Pickup radius applies to each pickup before the third boarding.
          if(order.filter(n=>n%2===0).length<3 && leg>pickupLimit)continue;
          visit(node,picked|bit,dropped,[...order,node],km+leg,mins+duration[at][node]);
        }else if(!(dropped&bit)){
          const node=3+ids[k]*2,leg=dist[at][node];
          if(Number.isFinite(leg))visit(node,picked,dropped|bit,[...order,node],km+leg,mins+duration[at][node]);
        }
      }
    };
    visit(0,0,0,[],0,0);
    if(!best)return;
    const route=best as {distance:number;minutes:number;order:number[]};
    const chosen=ids.map(i=>pool[i]);
    const amount=chosen.reduce((n,c)=>n+c.fare,0);
    const first=route.order[0],last=route.order[route.order.length-1];
    let aboard=0;
    const occupancy=route.order.map(n=>{if(n%2===0)aboard++;else aboard--;return aboard;});
    const passengers=chosen.map((c,i)=>({name:'Пасажир '+(i+1),acceptance:100,noShow:0,km:c.passengerKm,fare:c.fare,avatar:String(i+1),pickup:displayTestAddress(c.request.origin),dropoff:displayTestAddress(c.request.destination)}));
    offers.push({id:'combo:'+chosen.map(c=>c.request.id).sort().join(':'),color:'#718096',live:true,amount,distance:route.distance,minutes:Math.max(1,Math.round(route.minutes)),pickupKm:dist[0][first],finalKm:dist[last][1],pickup:displayTestAddress(pool[Math.floor((first-2)/2)].request.origin),dropoff:displayTestAddress(pool[Math.floor((last-3)/2)].request.destination),mapStops:route.order.map(n=>[points[n].lon,points[n].lat] as MapPoint),occupancy,approach:[[start.lon,start.lat],[points[first].lon,points[first].lat]],departure:[[points[last].lon,points[last].lat],[end.lon,end.lat]],stopNumbers:route.order.map(n=>ids.indexOf(Math.floor((n-2)/2))+1),stopKinds:route.order.map(n=>n%2===0?'pickup' as const:'dropoff' as const),passengers});
  };
  for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
    solve([i,j]);
    if(max>=3)for(let k=j+1;k<pool.length;k++)solve([i,j,k]);
  }
  return offers.sort((a,b)=>perKm(b)-perKm(a)).slice(0,30);
}

function offerMapRoute(offer: DriverOffer, separate = false): MapRoute {
  return { stops: offer.mapStops, color: offer.color, kind: offer.live ? 'passenger' : 'demo', separate, occupancy: separate ? undefined : offer.occupancy, approach: separate ? undefined : offer.approach, departure: separate ? undefined : offer.departure, stopNumbers: separate ? undefined : offer.stopNumbers ?? offer.mapStops.map((_,i)=>i%offer.passengers.length+1), stopKinds: separate ? undefined : offer.stopKinds };
}

// Preview data only. Never use these values to accept a real ride or charge a passenger.
const previewOffers: DriverOffer[] = [
  { id: 'red', color: '#FF4256', amount: 870, distance: 23.6, minutes: 42, pickupKm: 2.1, finalKm: 3.4, pickup: 'просп. Відрадний, 3', dropoff: 'просп. Григоренка, 22',
    mapStops: [[30.444, 50.436], [30.465, 50.431], [30.511, 50.429], [30.553, 50.418], [30.592, 50.409], [30.625, 50.403]],
    passengers: [
    { name: 'Олексій', acceptance: 97, noShow: 0, km: 8.1, fare: 320, avatar: 'О' },
    { name: 'Марія', acceptance: 95, noShow: 2, km: 7.5, fare: 280, avatar: 'М' },
    { name: 'Ігор', acceptance: 100, noShow: 0, km: 11.2, fare: 270, avatar: 'І' },
  ] },
  { id: 'green', color: '#23DE75', amount: 750, distance: 22, minutes: 38, pickupKm: 1.8, finalKm: 3.1, pickup: 'вул. Лісова, 7', dropoff: 'Харківське шосе, 144',
    mapStops: [[30.446, 50.440], [30.478, 50.432], [30.526, 50.428], [30.562, 50.418], [30.600, 50.411], [30.624, 50.404]],
    passengers: [
    { name: 'Анна', acceptance: 98, noShow: 0, km: 6.9, fare: 260, avatar: 'А' },
    { name: 'Дмитро', acceptance: 96, noShow: 1, km: 7.4, fare: 250, avatar: 'Д' },
    { name: 'Сергій', acceptance: 94, noShow: 3, km: 7.7, fare: 240, avatar: 'С' },
  ] },
  { id: 'blue', color: '#36A9FF', amount: 690, distance: 21, minutes: 36, pickupKm: 2.6, finalKm: 2.8, pickup: 'вул. Вишгородська, 45', dropoff: 'вул. Бориспільська, 40',
    mapStops: [[30.450, 50.434], [30.490, 50.431], [30.538, 50.424], [30.575, 50.417], [30.605, 50.409], [30.627, 50.403]],
    passengers: [
    { name: 'Віктор', acceptance: 93, noShow: 3, km: 6.5, fare: 230, avatar: 'В' },
    { name: 'Юлія', acceptance: 95, noShow: 0, km: 7, fare: 220, avatar: 'Ю' },
    { name: 'Роман', acceptance: 95, noShow: 1, km: 7.5, fare: 240, avatar: 'Р' },
  ] },
];
// Demo addresses are illustrative: coordinate points and names require geocoding verification.
const demoPassengerAddresses: Record<string,{pickup:string;dropoff:string}[]> = {
  red:[
    {pickup:'проспект Відрадний, 3',dropoff:'вулиця Борщагівська, 174'},
    {pickup:'вулиця Гарматна, 20',dropoff:'проспект Соборності, 7'},
    {pickup:'вулиця Дегтярівська, 53',dropoff:'проспект Петра Григоренка, 22'},
  ],
  green:[
    {pickup:'вулиця Лісова, 7',dropoff:'вулиця Будівельників, 32'},
    {pickup:'вулиця Червоноткацька, 42',dropoff:'Харківське шосе, 19'},
    {pickup:'проспект Соборності, 12',dropoff:'Харківське шосе, 144'},
  ],
  blue:[
    {pickup:'вулиця Вишгородська, 45',dropoff:'вулиця Олени Теліги, 17'},
    {pickup:'вулиця Кирилівська, 160',dropoff:'проспект Миколи Бажана, 3'},
    {pickup:'вулиця Глибочицька, 32',dropoff:'вулиця Бориспільська, 40'},
  ],
};
for (const offer of previewOffers) {
  offer.passengers.forEach((p,i)=>{
    p.pickup=demoPassengerAddresses[offer.id]?.[i]?.pickup;
    p.dropoff=demoPassengerAddresses[offer.id]?.[i]?.dropoff;
  });
}
const formatRate = (rate: number) => Number(rate).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
const perKm = (o: DriverOffer) => o.distance > 0 ? o.amount / o.distance : 0;
const perHour = (o: DriverOffer) => o.minutes > 0 ? o.amount / o.minutes * 60 : 0;
function MapPointPicker({ initial, onConfirm, onCancel }: { initial: AddressSuggestion | null; onConfirm: (p: AddressSuggestion) => void; onCancel: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const point = useRef<{lat:number;lon:number}>({lat:initial?.lat ?? 50.4501,lon:initial?.lon ?? 30.5234});
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const receive = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow && e.data?.type === 'routeshare-map-point') point.current = {lat:e.data.lat,lon:e.data.lon}; };
    window.addEventListener('message',receive);
    return () => window.removeEventListener('message',receive);
  }, []);
  const confirm = async () => {
    setBusy(true);
    const {lat,lon} = point.current;
    let district=''; let label = 'Адресу не визначено';
    try {
      const response = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=uk&lat='+lat+'&lon='+lon);
      if (response.ok) { const result=await response.json(); const formatted=reverseLabel(result,label);label=formatted.label;district=formatted.district; }
    } catch {}
    onConfirm({label,district,lat,lon,source:'map'});setBusy(false);
  };
  return <View style={{ backgroundColor:'#202020',padding:10,borderRadius:14,gap:9 }}>
    <Text style={{color:'#FFFFFF',fontWeight:'900',fontSize:16}}>Обрати точку на мапі</Text>
    {Platform.OS === 'web' ? <View style={{height:340,borderRadius:10,overflow:'hidden'}}><iframe ref={frame} src="/Routeshare/pick-point.html" onLoad={() => frame.current?.contentWindow?.postMessage({type:'routeshare-map-center',lat:point.current.lat,lon:point.current.lon},'*')} style={{width:'100%',height:'100%',border:0}} title="Вибір точки на мапі" /></View> : <Text style={{color:'#FFFFFF'}}>Вибір точки на мапі доступний у вебверсії.</Text>}
    <View style={{flexDirection:'row',gap:8}}>
      <TouchableOpacity onPress={onCancel} style={{flex:1,padding:12,backgroundColor:'#454545',borderRadius:9,alignItems:'center'}}><Text style={{color:'#FFFFFF'}}>Скасувати</Text></TouchableOpacity>
      <TouchableOpacity onPress={confirm} disabled={busy || Platform.OS !== 'web'} style={{flex:1,padding:12,backgroundColor:'#BFC1C4',borderRadius:9,alignItems:'center'}}><Text style={{color:'#202124',fontWeight:'900'}}>{busy?'Визначаємо адресу…':'Підтвердити точку'}</Text></TouchableOpacity>
    </View>
  </View>;
}
function DriverAddressPicker({ label, value, district, onValue, onPoint, suggestions, onSelect, error }: {
  label: string; value: string; district?:string; onValue: (v: string) => void; onPoint: (p: AddressSuggestion | null) => void;
  suggestions: AddressSuggestion[]; onSelect: (p: AddressSuggestion) => void; error: (message: string) => void;
}) {
  const [house,setHouse]=useState('');
  const [street,setStreet]=useState('');
  const [showMap,setShowMap]=useState(false);
  const [busy,setBusy]=useState(false);
  const choose=(point:AddressSuggestion)=>{
    if(point.houseNumber || isAddressPlace(point.label)){onSelect(point);setStreet('');setHouse('');return;}
    setStreet(point.label);setHouse('');onValue(point.label);onPoint(point);
  };
  const confirm=async()=>{
    if(!street)return;
    setBusy(true);error('');
    try{
      const rows=await lookupAddresses(street);
      const selected=rows.find(p=>p.label===street)||rows[0];
      const resolved=await resolveOptionalHouse(street,house,selected);
      if(resolved){
        onSelect(resolved.point);setStreet('');setHouse('');
        if(resolved.approximate)error('Номер будинку не підтверджено. Точка орієнтовна.');
      }else error('Вулицю не знайдено. Обери точку на мапі.');
    }catch(e){error(String(e));}
    finally{setBusy(false);}
  };
  return <View style={{gap:6}}>
    <Text style={{color:'#9AB7C5',fontSize:12}}>{label}</Text>
    <View style={{flexDirection:'row',gap:5,alignItems:'center',backgroundColor:'#393939',borderRadius:9}}>
      <TextInput value={value} onChangeText={v=>{onValue(v);onPoint(null);setStreet('');setHouse('');}} placeholder="Вулиця" placeholderTextColor="#8295A5" style={{flex:1,minWidth:0,color:'#FFFFFF',padding:11,fontSize:15}}/>
      {!!street&&<TextInput autoFocus value={house} onChangeText={setHouse} onSubmitEditing={confirm} placeholder="№ буд." keyboardType="default" placeholderTextColor="#8295A5" style={{width:83,borderLeftWidth:1,borderLeftColor:'#526777',color:'#FFFFFF',paddingVertical:11,paddingHorizontal:6,fontSize:15}}/>}
      {!!street&&<TouchableOpacity onPress={confirm} disabled={busy} style={{padding:8}}><Text style={{color:'#52C7AF',fontWeight:'900',fontSize:17}}>✓</Text></TouchableOpacity>}
      {!!value&&<TouchableOpacity onPress={()=>{onValue('');onPoint(null);setStreet('');setHouse('');}} style={{padding:8}}><Text style={{color:'#FFFFFF',fontSize:21}}>×</Text></TouchableOpacity>}
    </View>
    {!!district&&<Text numberOfLines={1} style={{fontSize:10,color:"#A3A3A3",lineHeight:12}}>{district}</Text>}
    <TouchableOpacity onPress={()=>setShowMap(v=>!v)} style={{paddingVertical:7}}><Text style={{color:'#38DCA4',fontWeight:'800'}}>◎ Обрати на мапі</Text></TouchableOpacity>
    {showMap&&<MapPointPicker initial={null} onCancel={()=>setShowMap(false)} onConfirm={p=>{onSelect(p);setStreet('');setHouse('');setShowMap(false);}}/>}
    {!street&&suggestions.slice(0,8).map((item,i)=><TouchableOpacity key={i} onPress={()=>choose(item)} style={{padding:10,borderBottomColor:'#344857',borderBottomWidth:1}}><Text style={{color:'#48DCA4',fontSize:14}}>{item.label}</Text></TouchableOpacity>)}
    {!!street&&<Text style={{color:'#A5BBC6',fontSize:12}}>Номер будинку необов'язковий. Натисни ✓, щоб обрати вулицю без номера.</Text>}
  </View>;
}
function RadiusSlider({value,onChange,max=15}:{value:number;onChange:(v:number)=>void;max?:number}){
  const [width,setWidth]=useState(280);
  const position=(x:number)=>onChange(Math.max(0.5,Math.min(max,Math.round((x/Math.max(1,width))*max*2)/2)));
  return <View style={{paddingVertical:14}}>
    <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true} onResponderGrant={e=>position(e.nativeEvent.locationX)} onResponderMove={e=>position(e.nativeEvent.locationX)} style={{height:34,justifyContent:'center'}}>
      <View pointerEvents="none" style={{height:7,backgroundColor:'#404040',borderRadius:5,overflow:'hidden'}}><View style={{width:width*value/max,height:7,backgroundColor:'#c6c6c6'}}/></View>
      <View pointerEvents="none" style={{position:'absolute',left:width*value/max,marginLeft:-12,width:24,height:24,borderRadius:12,backgroundColor:'#E6FFF2',borderWidth:5,borderColor:'#AAB5C2',shadowColor:'#000000',shadowOpacity:.6,shadowRadius:6}}/>
    </View>
    <View style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={{color:'#8499A8'}}>0,5 км</Text><Text style={{color:'#8499A8'}}>{max} км · крок 0,5</Text></View>
  </View>;
}
function DriverOfferList({ liveRequests, onRefresh, design, view, selectedOffer, onSelectOffer, onBack, adminTools=false }: { adminTools?: boolean; liveRequests: TestPassengerRequest[]; onRefresh: () => void; design: Design; view: 'list' | 'map' | 'offer'; selectedOffer: DriverOffer | null; onSelectOffer: (offer: DriverOffer) => void; onBack: () => void }) {
  const readDriverFilter=(key:string,fallback:number|boolean)=>{
    if(Platform.OS!=='web'||typeof window==='undefined')return fallback;
    try{const value=JSON.parse(window.localStorage.getItem('rs-driver-filter-'+key)||'null');return typeof value===typeof fallback?value:fallback;}catch{return fallback;}
  };
  const [seats, setSeats] = useState<number>(()=>readDriverFilter('seats',3) as number);
  const [pickupLimit, setPickupLimit] = useState<number>(()=>readDriverFilter('pickup',3) as number);
  const [finalLimit, setFinalLimit] = useState<number>(()=>readDriverFilter('final',4) as number);
  const [unique, setUnique] = useState<boolean>(()=>readDriverFilter('unique',true) as boolean);
  const [online,setOnline]=useState<boolean>(()=>readDriverFilter('online',true) as boolean);
  useEffect(()=>{
    if(Platform.OS!=='web'||typeof window==='undefined')return;
    for(const [key,value] of [['seats',seats],['pickup',pickupLimit],['final',finalLimit],['unique',unique]] as const)
      window.localStorage.setItem('rs-driver-filter-'+key,JSON.stringify(value));
  },[seats,pickupLimit,finalLimit,unique]);
  const [seedBusy,setSeedBusy] = useState(false);
  const [seedMessage,setSeedMessage] = useState('');
  // These are actual test API records, not visual-only demo lines.
  // All points originate from the current driver's OSRM road geometry.
  const seedNearbyRequests = async () => {
    if (!driverStart || !destinationPoint || seedBusy) return;
    setSeedBusy(true); setSeedMessage('Перевіряємо готовність сервера…');
    try {
      const readiness=await getTestReadiness();
      if(!readiness.ready) {
        setSeedMessage('Сервер не готовий: відсутні міграції '+readiness.missing.join(', ')+'. Онови Render API.');
        setSeedBusy(false);
        return;
      }
    }catch(e){
      setSeedMessage('Не вдалося перевірити сервер: '+(e instanceof Error?e.message:'помилка'));
      setSeedBusy(false);
      return;
    }
    setSeedMessage('Прокладаємо маршрут водія…');
    let created = 0;
    try {
      const url='https://router.project-osrm.org/route/v1/driving/'+driverStart.lon+','+driverStart.lat+';'+destinationPoint.lon+','+destinationPoint.lat+'?overview=full&geometries=geojson';
      const response=await fetch(url);
      if(!response.ok)throw Error('OSRM недоступний');
      const geometry=(await response.json()).routes?.[0]?.geometry?.coordinates as number[][] | undefined;
      if(!geometry || geometry.length<8)throw Error('Маршрут водія занадто короткий або недоступний');
      const cumulative=[0];
      for(let i=1;i<geometry.length;i++){
        const a=geometry[i-1],b=geometry[i];
        cumulative.push(cumulative[i-1]+Math.hypot((b[1]-a[1])*111000,(b[0]-a[0])*71000));
      }
      const total=cumulative[cumulative.length-1];
      if(total<2500)throw Error('Для тесту потрібен маршрут водія від 2,5 км');
      const pointAt=(fraction:number): Coordinates=>{
        const target=total*fraction;
        let i=1;while(i<cumulative.length-1 && cumulative[i]<target)i++;
        const part=(target-cumulative[i-1])/Math.max(0.001,cumulative[i]-cumulative[i-1]);
        return {lon:geometry[i-1][0]+(geometry[i][0]-geometry[i-1][0])*part,lat:geometry[i-1][1]+(geometry[i][1]-geometry[i-1][1])*part};
      };
      // Generate candidate stops on neighboring routable streets rather than on
      // the driver's polyline. Snap to OSRM roads and validate actual driving
      // distances, including one-way restrictions and access direction.
      const nearbyRoadPoint=async(fraction:number,side:number):Promise<Coordinates>=>{
        const anchor=pointAt(fraction);
        const before=pointAt(Math.max(.01,fraction-.008));
        const after=pointAt(Math.min(.99,fraction+.008));
        const dx=(after.lon-before.lon)*71000,dy=(after.lat-before.lat)*111000;
        const length=Math.hypot(dx,dy)||1;
        const offsets=[450,700,280,950,180];
        for(const meters of offsets){
          const lat=anchor.lat+side*(dx/length)*meters/111000;
          const lon=anchor.lon-side*(dy/length)*meters/71000;
          try{
            const response=await fetch('https://router.project-osrm.org/nearest/v1/driving/'+lon+','+lat+'?number=1');
            if(!response.ok)continue;
            const data=await response.json();
            const candidate=data.waypoints?.[0];
            if(!candidate?.location||candidate.distance>140)continue;
            const point={lon:candidate.location[0],lat:candidate.location[1]};
            const separation=Math.hypot((point.lat-anchor.lat)*111000,(point.lon-anchor.lon)*71000);
            if(separation<130||separation>1300)continue;
            const check=await fetch('https://router.project-osrm.org/route/v1/driving/'+anchor.lon+','+anchor.lat+';'+point.lon+','+point.lat+'?overview=false');
            if(!check.ok)continue;
            const route=(await check.json()).routes?.[0];
            if(!route||route.distance>3200)continue;
            return point;
          }catch{}
        }
        // Dense urban roads, bridges and one-way streets may make a strict
        // perpendicular search fail. Use a real OSRM waypoint on the driver's
        // route as a safe fallback, rather than aborting all three requests.
        return anchor;
      };
      const reverse=async(p:Coordinates)=>{
        try {
          const response=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=uk&lat='+p.lat+'&lon='+p.lon);
          if(!response.ok)throw Error('reverse');
          const data=await response.json();const a=data.address||{};
          return [a.road||a.pedestrian||a.residential||a.suburb,a.house_number,a.city||a.town||'Київ'].filter(Boolean).join(', ') || p.lat.toFixed(5)+', '+p.lon.toFixed(5);
        }catch{return 'GPS '+p.lat.toFixed(5)+', '+p.lon.toFixed(5);}
      };
      const key='routeshare.generated-test-profile';
      let id=window.localStorage.getItem(key);
      if(!id){id=testUuid();window.localStorage.setItem(key,id);}
      await registerTestProfile({id,name:'Тестовий пасажир RouteShare',phone:''});
      const pairs:[[number,number],[number,number],[number,number]]=[[0.12,0.46],[0.27,0.68],[0.48,0.88]];
      for(const [index,[from,to]] of pairs.entries()){
        setSeedMessage('Шукаємо сусідні вулиці для заявки '+(index+1)+'/3…');
        const [originPoint,destinationPoint]=await Promise.all([
          nearbyRoadPoint(from,index%2===0?1:-1),
          nearbyRoadPoint(to,index%2===0?-1:1),
        ]);
        // Validate the entire passenger journey before saving it.
        await roadDistanceKm(originPoint,destinationPoint);
        const [origin,destination]=await Promise.all([reverse(originPoint),reverse(destinationPoint)]);
        const departureStart=new Date();
        const departureEnd=new Date(departureStart.getTime()+11*60000);
        await createTestPassengerRequest({origin,destination,originPoint,destinationPoint,departureStart:departureStart.toISOString(),departureEnd:departureEnd.toISOString(),offeredRateUahPerKm:15},id);
        created++;setSeedMessage('Створено '+created+'/3 заявок');
      }
      await onRefresh();
      setSeedMessage('Створено 3 заявки. Де сусідні вулиці недоступні — використано дорожню точку основного маршруту.');
    }catch(e){setSeedMessage('Створено '+created+'/3. '+(e instanceof Error?e.message:'Помилка'));}
    finally{setSeedBusy(false);}
  };
  const [showDemo] = useState(false);
  const [sortBy, setSortBy] = useState<'km' | 'hour'>('km');
  const [replaceName, setReplaceName] = useState<string | null>(null);
  const [increase, setIncrease] = useState(0);
  const [gps, setGps] = useState<{lat: number; lon: number} | null>(null);
  const [gpsMessage, setGpsMessage] = useState('GPS не ввімкнено');
  const requestGps = () => {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.geolocation) { setGpsMessage('Геолокація недоступна'); return; }
    setGpsMessage('Визначаємо місце…');
    navigator.geolocation.getCurrentPosition(async p => { const point=await readablePoint(p.coords.latitude,p.coords.longitude,'gps');setGps(point);setStartPoint(point);setManualStart(point.label);setGpsMessage(point.label); }, e => setGpsMessage('GPS: ' + e.message), { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 });
  };
  const savedDriverRoute=()=>{
    if(Platform.OS!=='web'||typeof window==='undefined')return {} as {start?:AddressSuggestion;end?:AddressSuggestion};
    try{return JSON.parse(window.localStorage.getItem('rs-driver-route')||'{}') as {start?:AddressSuggestion;end?:AddressSuggestion};}catch{return {};}
  };
  const [destination, setDestination] = useState(()=>savedDriverRoute().end?.label||'');
  const [destinationPoint, setDestinationPoint] = useState<AddressSuggestion | null>(()=>savedDriverRoute().end||null);
  const [destinationSuggestions, setDestinationSuggestions] = useState<AddressSuggestion[]>([]);
  const [manualStart, setManualStart] = useState(()=>savedDriverRoute().start?.label||'');
  const [manualSuggestions, setManualSuggestions] = useState<AddressSuggestion[]>([]);
  const [manualOpen, setManualOpen] = useState(false);
  const [filterOwner,setFilterOwner]=useState<'list'|'map'|'offer'>('list');
  const [seatMenu,setSeatMenu]=useState(false);
  const [filterScreen,setFilterScreen] = useState<'pickup'|'final'|'all'|null>(null);
  const [startPoint, setStartPoint] = useState<AddressSuggestion | null>(()=>savedDriverRoute().start||null);
  useEffect(()=>{if(Platform.OS==='web'&&typeof window!=='undefined')window.localStorage.setItem('rs-driver-route',JSON.stringify({start:startPoint,end:destinationPoint}));},[startPoint,destinationPoint]);
  const driverStart = startPoint ?? gps;
  const [driverRouteKm, setDriverRouteKm] = useState<number | null>(null);
  const [driverRouteError, setDriverRouteError] = useState('');
  useEffect(() => {
    if (destinationPoint || destination.trim().length < 2) { setDestinationSuggestions([]); return; }
    let active = true;
    const timer = setTimeout(() => lookupAddresses(destination).then(rows => { if (active) setDestinationSuggestions(rows); setDriverRouteError(rows.length ? '' : 'Немає підказок. Спробуй назву вулиці без номера або обери на мапі.'); }).catch(e => { if (active) setDriverRouteError(e.message); }), 350);
    return () => { active = false; clearTimeout(timer); };
  }, [destination, destinationPoint]);
  useEffect(() => {
    if (startPoint || manualStart.trim().length < 2) { setManualSuggestions([]); return; }
    let active = true;
    const timer = setTimeout(() => lookupAddresses(manualStart).then(rows => { if (active) setManualSuggestions(rows); setDriverRouteError(rows.length ? '' : 'Немає підказок. Спробуй назву вулиці без номера або обери на мапі.'); }).catch(e => { if (active) setDriverRouteError(e.message); }), 350);
    return () => { active = false; clearTimeout(timer); };
  }, [manualStart, startPoint]);
  useEffect(() => {
    if (!driverStart || !destinationPoint) { setDriverRouteKm(null); return; }
    let active = true; setDriverRouteError('');
    roadDistanceKm(driverStart, destinationPoint).then(km => { if (active) setDriverRouteKm(km); }).catch(e => { if (active) { setDriverRouteKm(null); setDriverRouteError(e.message); } });
    return () => { active = false; };
  }, [driverStart, destinationPoint]);
  const adjust = (value: number, delta: number) => Math.min(7, Math.max(0.5, Math.round((value + delta) * 10) / 10));
  const [eligibleRequests, setEligibleRequests] = useState<MatchedRequest[]>([]);
  const [matchingState, setMatchingState] = useState('Для підбору вкажи початок і кінець маршруту');
  // Polling returns a fresh array every five seconds. Re-run routing only when request content changes.
  const liveRequestSignature=JSON.stringify(liveRequests.map(r=>[r.id,r.origin,r.destination,r.originPoint,r.destinationPoint,r.offeredRateUahPerKm]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
  const latestLiveRequests=useRef(liveRequests);
  latestLiveRequests.current=liveRequests;
  useEffect(() => {
    if (!driverStart || !destinationPoint) {
      setEligibleRequests([]);
      setMatchingState('Вкажи початок (GPS або вручну) та кінцеву адресу водія');
      return;
    }
    if (!liveRequests.length) { setEligibleRequests([]); setMatchingState('Немає активних пасажирських заявок'); return; }
    let active = true;
    setMatchingState('Перевіряємо відстані по дорогах…');
    const requests=latestLiveRequests.current;
    const run=async()=>{
      const outcomes=await Promise.all(requests.map(async(request):Promise<{match?:MatchedRequest;error?:string}>=>{
        try{
          const [pickup,dropoff]=await Promise.all([request.originPoint || resolveAddress(request.origin),request.destinationPoint || resolveAddress(request.destination)]);
          if(!pickup||!dropoff)return {error:'адресу не знайдено'};
          const [pickupKm,finalKm,passengerKm]=await Promise.all([
            roadDistanceKm(driverStart,pickup),roadDistanceKm(dropoff,destinationPoint),roadDistanceKm(pickup,dropoff)
          ]);
          if(![pickupKm,finalKm,passengerKm].every(Number.isFinite))return {error:'немає дорожнього маршруту'};
          return {match:{request,pickupKm,finalKm,passengerKm,fare:Math.ceil(passengerKm*request.offeredRateUahPerKm),
            mapStops:[toMapPoint(pickup),toMapPoint(dropoff)]}};
        }catch{return {error:'помилка геокодування або маршрутизації'};}
      }));
      if(!active)return;
      const results=outcomes.flatMap(o=>o.match?[o.match]:[]);
      results.sort((a,b)=>(b.fare/(b.pickupKm+b.passengerKm+b.finalKm||1))-(a.fare/(a.pickupKm+a.passengerKm+a.finalKm||1)));
      setEligibleRequests(results);
      const outside=results.filter(c=>c.pickupKm>pickupLimit||c.finalKm>finalLimit).length;
      const errors=outcomes.filter(o=>o.error).length;
      setMatchingState('Усього '+requests.length+' · у фільтрі '+(results.length-outside)+' · поза фільтром '+outside+' · не розраховано '+errors);
    };
    run();
    return () => { active = false; };
  }, [driverStart?.lat,driverStart?.lon,destinationPoint?.lat,destinationPoint?.lon,liveRequestSignature,pickupLimit,finalLimit]);
  const [combinedOffers,setCombinedOffers]=useState<DriverOffer[]>([]);
  const [comboStatus,setComboStatus]=useState('');
  useEffect(()=>{
    if(!driverStart||!destinationPoint||eligibleRequests.length<2){setCombinedOffers([]);setComboStatus('');return;}
    let active=true;
    setComboStatus('Розрахунок комбінацій по дорогах…');
    buildCombinedOffers(eligibleRequests,driverStart,destinationPoint,seats,pickupLimit,finalLimit).then(rows=>{
      if(active){setCombinedOffers(rows);setComboStatus('Комбінацій: '+rows.length);}
    }).catch(e=>{if(active){setCombinedOffers([]);setComboStatus('Комбінації недоступні: '+String(e));}});
    return ()=>{active=false;};
  },[eligibleRequests,driverStart,destinationPoint,seats,pickupLimit,finalLimit]);
  // Real test requests and preview combinations share one ranking and the same cards.
  // A live single-passenger offer uses its verified road distances; travel time is estimated.
  const liveOffers: DriverOffer[] = eligibleRequests.filter(c=>c.pickupKm<=pickupLimit&&c.finalKm<=finalLimit).map(({request, pickupKm, finalKm, passengerKm, fare, mapStops}) => {
    const distance = pickupKm + passengerKm + finalKm;
    const pickup = displayTestAddress(request.origin);
    const dropoff = displayTestAddress(request.destination);
    return {
      id: request.id, color: '#718096', live: true, amount: fare,
      distance, minutes: Math.max(1, Math.round(distance / 25 * 60)),
      pickupKm, finalKm, pickup, dropoff, mapStops,
      passengers: [{ name: 'Тестовий пасажир', acceptance: 100, noShow: 0,
        km: passengerKm, fare, avatar: 'Т', pickup, dropoff }],
    };
  });
  const [calculatedDemos,setCalculatedDemos]=useState<DriverOffer[]>([]);
  const [demoRouteStatus,setDemoRouteStatus]=useState('');
  useEffect(()=>{
    if(!showDemo){setCalculatedDemos([]);setDemoRouteStatus('');return;}
    if(!driverStart||!destinationPoint){setCalculatedDemos(previewOffers);setDemoRouteStatus('Вкажи початок і кінець водія для розрахунку демо');return;}
    let active=true;
    setDemoRouteStatus('Розрахунок демо по дорогах…');
    const run=async()=>{
      const output:DriverOffer[]=[];
      for(const offer of previewOffers){
        try{
          const points=[toMapPoint(driverStart),...offer.mapStops,toMapPoint(destinationPoint)];
          const coords=points.map(([lon,lat])=>lon+','+lat).join(';');
          const response=await fetch('https://router.project-osrm.org/route/v1/driving/'+coords+'?overview=false&steps=false');
          if(!response.ok)throw Error('OSRM '+response.status);
          const route=(await response.json()).routes?.[0];
          if(!route?.legs?.length)throw Error('Маршрут не знайдено');
          const legs=route.legs as {distance:number;duration:number}[];
          const pickupKm=legs[0].distance/1000;
          const finalKm=legs[legs.length-1].distance/1000;
          output.push({...offer,pickupKm,finalKm,distance:route.distance/1000,minutes:Math.max(1,Math.ceil(route.duration/60)),
            approach:[points[0],points[1]],departure:[points[points.length-2],points[points.length-1]]});
        }catch{output.push(offer);}
      }
      if(active){setCalculatedDemos(output);setDemoRouteStatus('Демо: відстані та час за дорогами (без пробок); при помилці мережі — тестові значення');}
    };
    run();
    return()=>{active=false;};
  },[showDemo,driverStart?.lat,driverStart?.lon,destinationPoint?.lat,destinationPoint?.lon]);
  // Test requests take priority: preview cards never compete with live test offers unless explicitly enabled.
  const rankedOffers = (online ? [...liveOffers,...combinedOffers,...(showDemo ? calculatedDemos : [])] : [])
    .filter(o=>!o.live || (o.passengers.length<=seats&&o.pickupKm<=pickupLimit&&o.finalKm<=finalLimit))
    .sort((a,b)=>sortBy==='km'?perKm(b)-perKm(a):perHour(b)-perHour(a));
  const seenPassengers=new Set<string>();
  const offers=rankedOffers.filter(o=>{
    if(!unique||!o.live)return true;
    const ids=o.id.startsWith('combo:')?o.id.slice(6).split(':'):[o.id];
    if(ids.some(id=>seenPassengers.has(id)))return false;
    ids.forEach(id=>seenPassengers.add(id));
    return true;
  }).map((o,i)=>({...o,color:priorityColors[i]??'#718096'}));
  const mapRoutes: MapRoute[] = [];
  if (view === 'map') {
    if (driverStart && destinationPoint) {
      mapRoutes.push({ stops: [toMapPoint(driverStart), toMapPoint(destinationPoint)], color: neutralRouteColor, kind: 'driver' });
    }
    // Draw individual demo passenger routes; do not connect unrelated riders into one line.
    mapRoutes.push(...offers.filter(offer => !offer.live).map(offer => offerMapRoute(offer, true)));
    // A combined offer is colored by membership, not by its synthetic combo ID.
    const priorityMemberColors=new Map<string,string>();
    for(const offer of offers.slice(0,3)){
      if(!offer.id.startsWith('combo:'))continue;
      for(const id of offer.id.slice(6).split(':'))if(!priorityMemberColors.has(id))priorityMemberColors.set(id,offer.color);
    }
    const priorityOffers = new Map(offers.slice(0, priorityColors.length).map(offer => [offer.id, offer]));
    const matchedOffers = new Map(liveOffers.map(offer => [offer.id, offer]));
    for (const request of liveRequests.slice(0, 15)) {
      const stops=request.originPoint && request.destinationPoint ? [toMapPoint(request.originPoint),toMapPoint(request.destinationPoint)] : matchedOffers.get(request.id)?.mapStops ?? [requestMapStop(request.origin), requestMapStop(request.destination)];
      const priority=priorityOffers.has(request.id);
      mapRoutes.push({
        stops,
        color: priorityOffers.get(request.id)?.color ?? priorityMemberColors.get(request.id) ?? neutralRouteColor,
        kind: 'passenger', separate: true,
        // Display approach and departure legs for the highest-ranked individual
        // offers as well as on the detail map.
        approach:priority&&driverStart&&Array.isArray(stops[0])?[toMapPoint(driverStart),stops[0] as MapPoint]:undefined,
        departure:priority&&destinationPoint&&Array.isArray(stops[stops.length-1])?[stops[stops.length-1] as MapPoint,toMapPoint(destinationPoint)]:undefined,
      });
    }
  }
  if(adminTools) return <View style={{gap:6}}><TouchableOpacity disabled={!driverStart||!destinationPoint||seedBusy} onPress={seedNearbyRequests} style={driverStyles.filter}><Text style={driverStyles.filterValue}>{seedBusy?'Створюємо…':'Створити 3 тестові маршрути'}</Text></TouchableOpacity><Text style={{color:'#AFC8D6',fontSize:11}}>{seedMessage||(!driverStart||!destinationPoint?'Спочатку вкажи початок і фінал водія':'За збереженим маршрутом водія')}</Text></View>;
  if (view === 'offer') return selectedOffer ? <DriverOfferDetail design={design} offer={selectedOffer} increase={increase} setIncrease={setIncrease} onBack={onBack} driverStart={driverStart} driverEnd={destinationPoint} /> : <View style={driverStyles.wrap}><Text style={driverStyles.empty}>Заявку ще не вибрано. Відкрий «Список» і натисни на потрібну комбінацію.</Text></View>;
  const filterMapRoutes:MapRoute[]=[...(driverStart?[{stops:[toMapPoint(driverStart)],kind:'driver' as const,color:'#526D85',radiusKm:[pickupLimit],pointsOnly:true}]:[]),...(destinationPoint?[{stops:[toMapPoint(destinationPoint)],kind:'driver' as const,color:'#9B6571',radiusKm:[finalLimit],pointsOnly:true}]:[])];
  const fixFilterPoint=async(lat:number,lon:number)=>{
    const p=await readablePoint(lat,lon,'map');
    if(filterScreen==='pickup'){setStartPoint(p);setManualStart(p.label);setManualSuggestions([]);}
    else {setDestinationPoint(p);setDestination(p.label);setDestinationSuggestions([]);}
  };
  if(filterScreen && view===filterOwner) return <View style={{backgroundColor:'#202020',padding:6,gap:4}}>
    <View style={{flexDirection:'row',alignItems:'flex-start',gap:6}}>
      <View style={{flex:1}}><DriverAddressPicker district={startPoint?.district} label="Посадка" value={manualStart} onValue={setManualStart} onPoint={setStartPoint} suggestions={manualSuggestions} onSelect={p=>{setStartPoint(p);setManualStart(p.label);setManualSuggestions([]);}} error={setDriverRouteError}/></View>
      <TouchableOpacity onPress={()=>setFilterScreen('pickup')} style={{padding:10,borderRadius:8,backgroundColor:filterScreen==='pickup'?'#D1D5DB':'#263747'}}><Text style={{color:filterScreen==='pickup'?'#172331':'#FFFFFF'}}>{pickupLimit.toFixed(1)} км</Text></TouchableOpacity>
    </View>
    <View style={{flexDirection:'row',alignItems:'flex-start',gap:6}}>
      <View style={{flex:1}}><DriverAddressPicker district={destinationPoint?.district} label="Кінцева адреса" value={destination} onValue={setDestination} onPoint={setDestinationPoint} suggestions={destinationSuggestions} onSelect={p=>{setDestinationPoint(p);setDestination(p.label);setDestinationSuggestions([]);}} error={setDriverRouteError}/></View>
      <TouchableOpacity onPress={()=>setFilterScreen('final')} style={{padding:10,borderRadius:8,backgroundColor:filterScreen==='final'?'#D1D5DB':'#263747'}}><Text style={{color:filterScreen==='final'?'#172331':'#FFFFFF'}}>{finalLimit.toFixed(1)} км</Text></TouchableOpacity>
    </View>
    <TouchableOpacity onPress={()=>{setStartPoint(null);setManualStart('');requestGps();setFilterScreen('pickup');}}><Text style={{color:'#CBD5E1',fontSize:12}}>⌖ Моє місцеположення</Text></TouchableOpacity>
    <RadiusSlider max={7} value={filterScreen==='pickup'?pickupLimit:finalLimit} onChange={filterScreen==='pickup'?setPickupLimit:setFinalLimit}/>
    <RouteMapPreview detail routes={filterMapRoutes} onLongPress={fixFilterPoint} compact/>
    {!!driverRouteError&&<Text style={{color:'#FF9C9C',fontSize:11}}>{driverRouteError}</Text>}
    <TouchableOpacity onPress={()=>setFilterScreen(null)} style={{padding:9,borderRadius:8,backgroundColor:'#D1D5DB',alignItems:'center'}}><Text style={{color:'#172331',fontWeight:'700'}}>Готово</Text></TouchableOpacity>
  </View>;
  return (
    <View style={[driverStyles.wrap, design === 'new' && { backgroundColor: '#E9F0F6', padding: 8, borderRadius: 14 }]}>
      <TouchableOpacity accessibilityRole="switch" accessibilityState={{checked:online}} onPress={()=>{const next=!online;setOnline(next);if(Platform.OS==='web'&&typeof window!=='undefined')window.localStorage.setItem('routeshare.driver-filter.online',JSON.stringify(next));}} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#262626',borderRadius:10,paddingHorizontal:12,paddingVertical:9,marginBottom:7,borderWidth:1,borderColor:online?'#1D9B70':'#566373'}}>
        <Text style={{color:'#FFFFFF',fontWeight:'800',fontSize:14}}>Пошук пасажирів</Text>
        <Text style={{color:online?'#42E5A3':'#AAB4BF',fontWeight:'900',fontSize:14}}>{online?'● ONLINE':'○ OFFLINE'}</Text>
      </TouchableOpacity>
      <View style={{flexDirection:'row',gap:6,alignItems:'center'}}>
        <TouchableOpacity onPress={()=>setSeatMenu(v=>!v)} style={driverStyles.filter}><Text style={driverStyles.legend}>Місць</Text><Text style={driverStyles.filterValue}>{seats} ▾</Text></TouchableOpacity>
        <TouchableOpacity onPress={()=>{setFilterOwner(view);setFilterScreen('pickup');}} style={driverStyles.filter}><Text style={driverStyles.legend}>Подача</Text><Text style={driverStyles.filterValue}>{pickupLimit.toFixed(1)} км</Text><Text numberOfLines={1} style={{color:'#CBD5E1',fontSize:10}}>{startPoint?.label||(gps?'Моє місцеположення':'Не задано')}</Text></TouchableOpacity>
        <TouchableOpacity onPress={()=>{setFilterOwner(view);setFilterScreen('final');}} style={driverStyles.filter}><Text style={driverStyles.legend}>Фінал</Text><Text style={driverStyles.filterValue}>{finalLimit.toFixed(1)} км</Text><Text numberOfLines={1} style={{color:'#CBD5E1',fontSize:10}}>{destinationPoint?.label||'Не задано'}</Text></TouchableOpacity>
      </View>
      {seatMenu&&<View style={{flexDirection:'row',gap:5}}>{[1,2,3].map(n=><TouchableOpacity key={n} onPress={()=>{setSeats(n);setSeatMenu(false);}} style={{padding:10,backgroundColor:seats===n?'#D1D5DB':'#263747',borderRadius:6}}><Text style={{color:seats===n?'#172331':'#FFFFFF'}}>{n}</Text></TouchableOpacity>)}</View>}
      <TouchableOpacity onPress={()=>setUnique(v=>!v)}><Text style={{color:'#C4CED8',fontSize:12}}>{unique?'☑':'☐'} Унікальні</Text></TouchableOpacity>
      {view === 'map' && <RouteMapPreview detail={false} routes={mapRoutes} />}
      {view === 'list' && <View style={driverStyles.sortRow}>
        <Text style={[driverStyles.count, design === 'new' && { color: '#27495E' }]}>Заявки ({offers.length})</Text>
        <Text style={[driverStyles.sortLabel, design === 'new' && { color: '#476175' }]}>Сортування:</Text>
        <TouchableOpacity onPress={() => setSortBy('km')} style={[driverStyles.sortChip, sortBy === 'km' && driverStyles.sortActive, design === 'new' && { backgroundColor: '#414141', borderRadius: 15 }]}><Text style={driverStyles.sortText}>₴/км</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setSortBy('hour')} style={[driverStyles.sortChip, sortBy === 'hour' && driverStyles.sortActive, design === 'new' && { backgroundColor: '#414141', borderRadius: 15 }]}><Text style={driverStyles.sortText}>₴/год</Text></TouchableOpacity>
      </View>}
      {view === 'list' && <Text style={{ color: design === 'new' ? '#526D7D' : '#9DB2C2', fontSize: 11, marginBottom: 5 }}>{matchingState}{comboStatus ? ' · '+comboStatus : ''}</Text>}
      {view === 'list' && offers.length === 0 && <Text style={driverStyles.empty}>{online?'Немає варіантів для цих фільтрів.':'Пошук вимкнено. Поточна поїздка не скасовується.'}</Text>}
      {view === 'list' && offers.map(o => (
        <TouchableOpacity key={o.id} onPress={() => onSelectOffer(o)} activeOpacity={0.8} style={[driverStyles.offer, { borderColor: '#33495C', borderLeftColor: o.color, borderLeftWidth: 4, borderTopWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderRadius: 16, paddingVertical: 12, marginBottom: 9, shadowColor: '#000000', shadowOpacity: 0.10, shadowRadius: 3, shadowOffset: {width:0,height:2}, elevation: 1 }, design === 'new' && { backgroundColor: '#FFFFFF' }]}>

          <View pointerEvents="none" style={{position:'absolute',left:1,right:1,top:1,height:155,overflow:'hidden',borderTopLeftRadius:15,borderTopRightRadius:15}}>
            <Image resizeMode="stretch" source={{uri:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="155"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+o.color+'" stop-opacity=".07"/><stop offset=".35" stop-color="'+o.color+'" stop-opacity=".035"/><stop offset=".76" stop-color="'+o.color+'" stop-opacity=".012"/><stop offset="1" stop-color="'+o.color+'" stop-opacity="0"/></linearGradient></defs><rect width="400" height="105" fill="url(#fade)"/></svg>')}} style={{width:'100%',height:155}} />
          </View>
          <View style={[driverStyles.metrics,{gap:4,alignItems:'center'}]}>
            <Text style={[driverStyles.total,{flexShrink:0,color:'#FFFFFF',textShadowColor:'transparent',textShadowRadius:0,textShadowOffset:{width:0,height:0}}]}>₴{o.amount}</Text>
            <Text style={{fontSize:10,color:'#A5B4C1',flexShrink:0}}>▴ {o.distance.toFixed(1)} км</Text>
            <Text style={[driverStyles.metric,{flexShrink:0,fontSize:11}]}><Text style={[driverStyles.green,{fontSize:17}]}>{perKm(o).toFixed(1)}</Text> ₴/км</Text>
            <Text style={{fontSize:10,color:'#A5B4C1',flexShrink:0}}>◷ {o.minutes} хв</Text>
            <Text style={[driverStyles.metric,{flexShrink:0,fontSize:11}]}><Text style={[driverStyles.orange,{fontSize:16}]}>{Math.round(perHour(o)).toLocaleString('uk-UA')}</Text> ₴/год</Text>
          </View>
          <View style={{gap:2,marginBottom:4}}>
            <View style={{flexDirection:'row',alignItems:'center',gap:5,minHeight:20}}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{color:'#A9B8C7',fontSize:10,width:84,flexShrink:0,textAlign:'left'}}>┄ {o.pickupKm.toFixed(1)} км ➜</Text>
              <Image source={{uri:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="21" viewBox="0 0 16 21"><path d="M8 1C4 1 1 4 1 8c0 5 7 12 7 12s7-7 7-12c0-4-3-7-7-7z" fill="#4ABFA5"/><path d="M8 2C4.7 2 2 4.7 2 8" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="1.3"/><circle cx="8" cy="8" r="3" fill="#182638"/></svg>')}} style={{width:13,height:17}} />
              <Text numberOfLines={1} style={[driverStyles.address,{flex:1,fontSize:14,marginBottom:0},design==='new'&&{color:'#244B61'}]}>{o.pickup}</Text>
            </View>
            <View style={{flexDirection:'row',alignItems:'center',gap:5,minHeight:20}}>
              <View style={{width:84,flexShrink:0}} />
              <Image source={{uri:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="21" viewBox="0 0 16 21"><path d="M8 1C4 1 1 4 1 8c0 5 7 12 7 12s7-7 7-12c0-4-3-7-7-7z" fill="#FF354B"/><path d="M8 2C4.7 2 2 4.7 2 8" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="1.3"/><circle cx="8" cy="8" r="3" fill="#182638"/></svg>')}} style={{width:13,height:17}} />
              <Text numberOfLines={1} style={[driverStyles.address,{fontSize:14,marginBottom:0,flexShrink:1}]}>{o.dropoff}</Text>
              <Text numberOfLines={1} style={{color:'#A9B8C7',fontSize:10,flexShrink:0,marginLeft:0}}>┄ {o.finalKm.toFixed(1)} км ➜</Text>
            </View>
          </View>

          {o.passengers.map(p => (
            <View key={p.name} style={driverStyles.person}>
              <View style={driverStyles.personAvatar}><Text style={driverStyles.personAvatarText}>{p.avatar}</Text></View>
              <Text numberOfLines={1} style={[driverStyles.personName, design === 'new' && { color: '#163D54' }]}>{p.name}</Text>
              <Text style={[driverStyles.acceptance, design === 'new' && { color: '#00854E' }]}>{p.acceptance}%</Text>
              <Text style={[driverStyles.noShow, design === 'new' && { color: '#B06B00' }]}>{p.noShow}%</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[driverStyles.personKm, design === 'new' && { color: '#244B61' }]}>{p.km.toFixed(1)} км</Text>
              <Text style={[driverStyles.personFare, design === 'new' && { color: '#27495E' }]}>₴{p.fare}</Text>
              <TouchableOpacity accessibilityLabel={'Замінити ' + p.name} onPress={() => setReplaceName(p.name)}><Text style={[driverStyles.replace, design === 'new' && { color: '#27495E' }]}>⟳</Text></TouchableOpacity>
            </View>
          ))}
        </TouchableOpacity>
      ))}
      {replaceName && <View style={driverStyles.confirm}><Text style={driverStyles.confirmText}>Замінити маршрут пасажира {replaceName}?</Text><View style={driverStyles.confirmActions}><TouchableOpacity onPress={() => setReplaceName(null)}><Text style={driverStyles.confirmText}>Ні</Text></TouchableOpacity><TouchableOpacity onPress={() => { setReplaceName(null); }}><Text style={driverStyles.confirmYes}>Так</Text></TouchableOpacity></View></View>}
      <Text style={[driverStyles.disclaimer, design === 'new' && { color: '#456579' }]}>Тестовий режим · бронювання неактивне · час орієнтовний</Text>
    </View>
  );
}

function RouteMapPreview({ detail, routes, onLongPress, compact=false }: { compact?:boolean; detail: boolean; routes: MapRoute[]; onLongPress?: (lat:number,lon:number)=>void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const payload = JSON.stringify(routes);
  const sendRoutes = useCallback(() => {
    const target = frame.current?.contentWindow;
    if (target) target.postMessage({ type: 'routeshare:routes', payload }, window.location.origin);
  }, [payload]);
  useEffect(sendRoutes, [sendRoutes]);
  useEffect(() => {
    if (!onLongPress || Platform.OS !== 'web') return;
    const receive=(event:MessageEvent)=>{
      if(event.source===frame.current?.contentWindow && event.origin===window.location.origin && event.data?.type==='routeshare:longpress'){
        const {lat,lon}=event.data;
        if(Number.isFinite(lat)&&Number.isFinite(lon))onLongPress(lat,lon);
      }
    };
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[onLongPress]);

  if (Platform.OS !== 'web') return <View style={detailStyles.mapPlaceholder}><Text style={detailStyles.mapText}>Веб-карта доступна у браузері.</Text></View>;
  return <View style={{ height: compact ? Math.max(120,typeof window!=='undefined'?window.innerHeight-265:240) : onLongPress ? Math.max(150,typeof window !== 'undefined' ? window.innerHeight-300 : 350) : detail ? 350 : Math.max(350, Platform.OS === 'web' && typeof window !== 'undefined' ? Math.min(window.innerWidth - 28, 650) : 350), borderRadius: 9, overflow: 'hidden', borderWidth: 1, borderColor: '#526373' }}>
    {React.createElement('iframe', {
      ref: frame, src: './route-map.html?v=36e855d&theme='+savedNav('mapTheme',['light','dark','system'],'light')+(onLongPress?'&quiet=1':''), onLoad: sendRoutes, title: 'Карта маршрутів RouteShare',
      style: { width: '100%', height: '100%', border: 0 },
    })}
  </View>;
}

// Detail preview uses the same sample offers as the list. No real reservations or negotiations.
function DriverOfferDetail({ design, offer, increase, setIncrease, onBack, driverStart, driverEnd }: {
  design: Design; offer: DriverOffer; increase: number; setIncrease: (value: number) => void; onBack: () => void; driverStart: Coordinates | null; driverEnd: Coordinates | null;
}) {
  const [message, setMessage] = useState('');
  const [roadEstimate,setRoadEstimate]=useState<{km:number;minutes:number}|null>(null);
  useEffect(()=>{
    let active=true;setRoadEstimate(null);
    const stops=[...(driverStart?[toMapPoint(driverStart)]:[]),...offer.mapStops,...(driverEnd?[toMapPoint(driverEnd)]:[])];
    if(stops.length<2)return;
    const coords=stops.map(([lon,lat])=>lon+','+lat).join(';');
    fetch('https://router.project-osrm.org/route/v1/driving/'+coords+'?overview=false').then(r=>r.json()).then(data=>{
      const route=data.routes?.[0];if(active&&route)setRoadEstimate({km:route.distance/1000,minutes:Math.ceil(route.duration/60)});
    }).catch(()=>{});
    return()=>{active=false;};
  },[offer.id,driverStart?.lat,driverStart?.lon,driverEnd?.lat,driverEnd?.lon]);
  const updated = Math.round(offer.amount * (1 + increase / 100));
  const displayKm=roadEstimate?.km??offer.distance;
  const displayMinutes=roadEstimate?.minutes??offer.minutes;
  return (
    <View style={[detailStyles.wrap, design === 'new' && { backgroundColor: '#E9F0F6', padding: 10, borderRadius: 16 }]}>
      <View style={[detailStyles.head, design === 'new' && { backgroundColor: '#414141', borderRadius: 15, padding: 10 }]}>
        <Text style={detailStyles.title}>Заявка {offer.live ? '' : '· демо'}</Text>
        <Text style={detailStyles.amount}>₴{updated}</Text>
        <Text style={detailStyles.stat}><Text style={detailStyles.km}>{(updated / displayKm).toFixed(1)}</Text> ₴/км</Text>
        <Text style={detailStyles.stat}>{roadEstimate?displayKm.toFixed(1)+' км · '+displayMinutes+' хв (без пробок)':'Час орієнтовний'} </Text>
        <Text style={detailStyles.stat}><Text style={detailStyles.hour}>{Math.round(updated / displayMinutes * 60)}</Text> ₴/год</Text>
      </View>
      <View style={[detailStyles.frame, { borderColor: offer.color }, design === 'new' && { backgroundColor: '#414141', borderRadius: 20, borderWidth: 2 }]}>
        <Text style={detailStyles.segment}>┄ {offer.pickupKm.toFixed(1)} км → Перша посадка</Text>
        {offer.passengers.map((p, index) => (
          <View key={p.name} style={detailStyles.passenger}>
            <View style={detailStyles.personTop}>
              <View style={driverStyles.personAvatar}><Text style={driverStyles.personAvatarText}>{p.avatar}</Text></View>
              <Text numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit minimumFontScale={0.75} style={detailStyles.name}>{p.name}</Text>
              <Text style={detailStyles.rating}>{p.acceptance}% · неявка {p.noShow}%</Text>
              <Text style={detailStyles.fare}>₴{p.fare}</Text>
            </View>
            <Text numberOfLines={1} style={detailStyles.address}><Text style={{color:'#4ABFA5'}}>●</Text>  {p.pickup || (index === 0 ? offer.pickup : 'Адреса не задана')}</Text>
            <Text numberOfLines={1} style={detailStyles.address}><Text style={{color:'#FF5365'}}>●</Text>  {p.dropoff || (index === offer.passengers.length - 1 ? offer.dropoff : 'Адреса не задана')}</Text>
            <View style={{flexDirection:'row',justifyContent:'flex-end'}}><Text numberOfLines={1} style={[detailStyles.distance,{flexShrink:0,minWidth:65}]}>{p.km.toFixed(1)} км</Text></View>
          </View>
        ))}
        <Text style={detailStyles.segment}>Остання висадка → ┄ {offer.finalKm.toFixed(1)} км до фінішу водія</Text>
      </View>
      <RouteMapPreview detail routes={[{...offerMapRoute(offer), approach:driverStart&&offer.mapStops.length? [toMapPoint(driverStart),offer.mapStops[0] as MapPoint]:offer.approach, departure:driverEnd&&offer.mapStops.length?[offer.mapStops[offer.mapStops.length-1] as MapPoint,toMapPoint(driverEnd)]:offer.departure}]} />
      <View style={detailStyles.priceRow}>
        <Text style={detailStyles.priceLabel}>Підвищення тарифу</Text>
        {[0,10,20,30,40,50].map(value => (
          <TouchableOpacity key={value} onPress={() => { setIncrease(value); setMessage(''); }} style={[detailStyles.priceChip, increase === value && detailStyles.priceActive]}>
            <Text style={detailStyles.priceText}>{value === 0 ? '—' : '+' + value + '%'}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={detailStyles.actions}>
        <TouchableOpacity onPress={onBack} style={detailStyles.back}><Text style={detailStyles.actionText}>Назад</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setMessage('Прийняття та запит нової ціни ще не підключені до сервера.')} style={detailStyles.accept}><Text style={detailStyles.actionText}>{increase ? 'Запропонувати' : 'Прийняти'}</Text></TouchableOpacity>
      </View>
      {!!message && <Text style={detailStyles.warning}>{message}</Text>}

    </View>
  );
}
const detailStyles = StyleSheet.create({
  wrap: { gap: 4 }, head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  title: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' }, amount: { color: '#FFFFFF', fontSize: 23, fontWeight: '900' },
  stat: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' }, km: { color: '#79CDB7', fontSize: 15, fontWeight: '900' },
  hour: { color: '#D6AE78', fontSize: 15, fontWeight: '900' }, frame: { borderWidth: 1, borderRadius: 11, padding: 7, gap: 2 },
  segment: { color: '#BFCBDA', fontSize: 11 }, passenger: { borderTopWidth: 1, borderTopColor: '#334050', paddingTop: 3, gap: 1 },
  personTop: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap:'nowrap' }, name: { color: '#FFFFFF', fontSize: 12, flex: 1, fontWeight: '700' },
  rating: { color: '#B8C8D6', fontSize: 10, flexShrink:0 }, fare: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', flexShrink:0 },
  address: { color: '#E1E9F2', fontSize: 11, marginLeft: 28 }, distance: { color: '#B5C6D8', fontSize: 10, textAlign: 'right', flexShrink:0 },
  mapPlaceholder: { height: 165, backgroundColor: '#313131', borderWidth: 1, borderColor: '#34485C', borderRadius: 10, justifyContent: 'center', alignItems: 'center', padding: 18, gap: 9 },
  mapTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' }, mapText: { color: '#AFC0D1', fontSize: 11, textAlign: 'center' },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center' }, priceLabel: { color: '#FFFFFF', fontSize: 11, width: '100%' },
  priceChip: { paddingVertical: 4, paddingHorizontal: 8, borderWidth: 1, borderColor: '#506073', borderRadius: 7 },
  priceActive: { borderColor: '#5BBEAA', backgroundColor: '#323232' }, priceText: { color: '#FFFFFF', fontSize: 11 },
  actions: { flexDirection: 'row', gap: 10 }, back: { flex: 1, padding: 8, alignItems: 'center', borderWidth: 1, borderColor: '#67798A', borderRadius: 8 },
  accept: { flex: 1, padding: 8, alignItems: 'center', backgroundColor: '#727272', borderRadius: 8 },
  actionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }, warning: { color: '#AFC0D1', fontSize: 10 },
});

const driverTheme = {
  text: '#F1F5F9',
  surface: '#182638',
  raised: '#213247',
  border: '#3F566B',
  divider: '#2A3948',
  accent: '#7CC8D6',
  positive: '#79CBB6',
  warning: '#DAC48B',
  muted: '#ABB8C7',
} as const;

const driverStyles = StyleSheet.create({
  wrap: { gap: 8 }, heading: { color: driverTheme.text, fontSize: 17, fontWeight: '800', marginBottom: 6 },
  preview: { color: '#D9B890', fontSize: 10 }, filters: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  filter: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: driverTheme.border, backgroundColor:driverTheme.raised, borderRadius: 14, paddingVertical: 12, paddingHorizontal:8, alignItems: 'center', justifyContent:'center', minHeight: 46 },
  legend: { color: '#D1DBE4', fontSize: 12, marginBottom: 3, fontWeight:'700' }, filterValue: { color: driverTheme.text, fontSize: 12, fontWeight: '900' },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8, minHeight: 40 },
  count: { color: driverTheme.text, fontSize: 14, fontWeight: '800', flex: 1 },
  sortLabel: { color: driverTheme.muted, fontSize: 10 },
  sortChip: { paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: driverTheme.border, backgroundColor:driverTheme.raised, borderRadius: 12, minHeight: 38, justifyContent:'center' },
  sortActive: { borderColor: driverTheme.accent, backgroundColor: '#464646' }, sortText: { color: driverTheme.text, fontSize: 11, fontWeight: '700' },
  offer: { backgroundColor: driverTheme.surface, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 6 },
  metrics: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6, flexWrap: 'wrap' },
  total: { color: driverTheme.text, fontSize: 24, fontWeight: '800' }, gps: { color: '#75C9B2', fontSize: 11, fontWeight: '700' },
  metric: { color: driverTheme.text, fontSize: 12, fontWeight: '600' }, green: { color: driverTheme.positive, fontSize: 17, fontWeight: '900' },
  orange: { color: driverTheme.warning, fontSize: 17, fontWeight: '900' }, address: { color: '#E1E9F0', fontSize: 10, marginBottom: 3 },
  tripInfo: { flexDirection: 'row', justifyContent: 'flex-end', gap: 14, marginBottom: 4 },
  tripInfoText: { color: driverTheme.muted, fontSize: 11 },
  person: { borderTopWidth: 1, borderTopColor: driverTheme.divider, flexDirection: 'row', alignItems: 'center', minHeight: 42, gap: 6 },
  personAvatar: { width: 23, height: 23, borderRadius: 12, backgroundColor: '#444444', alignItems: 'center', justifyContent: 'center' },
  personAvatarText: { color: driverTheme.text, fontSize: 10, fontWeight: '700' }, personName: { flex: 1, minWidth: 0, flexShrink: 1, color: driverTheme.text, fontSize: 14, fontWeight:'600' },
  acceptance: { color: driverTheme.positive, fontSize: 14, fontWeight: '700', width: 36, textAlign: 'right' },
  noShow: { color: driverTheme.warning, fontSize: 13, fontWeight: '700', width: 27, textAlign: 'right' },
  personKm: { color: '#D5DEE8', fontSize: 13, width: 52, flexShrink: 0, textAlign: 'right' },
  personFare: { color: driverTheme.text, fontSize: 15, fontWeight: '800', width: 48, textAlign: 'right' },
  replace: { color: driverTheme.text, fontSize: 23, marginLeft: 3 }, empty: { color: driverTheme.muted, padding: 15 },
  confirm: { backgroundColor: '#313131', borderRadius: 12, padding: 14, gap: 12 },
  confirmText: { color: driverTheme.text, fontSize: 13 }, confirmActions: { flexDirection: 'row', justifyContent: 'space-around' },
  confirmYes: { color: '#7CCDB9', fontWeight: '900' }, disclaimer: { color: '#8A9BAB', fontSize: 10, marginTop: 4 },
});

function TestRequestCard({ request, onCancel, admin = false }: { request: TestPassengerRequest; onCancel: (id: string) => void; admin?: boolean }) {
  const departure = new Date(request.departureStart).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return (
    <View style={styles.testRequestCard}>
      <View style={styles.testRequestHeader}>
        <Text style={styles.testRequestBadge}>ТЕСТ · {request.status==='cancelled'?'СКАСОВАНО':request.status==='completed'?'ЗАВЕРШЕНО':request.status==='accepted'?'ПРИЙНЯТО ВОДІЄМ':request.isMine ? 'ТВОЯ ЗАЯВКА' : 'ІНШИЙ ПРОФІЛЬ'}</Text>
        <Text style={styles.testRequestRate}>{formatRate(request.offeredRateUahPerKm)} грн/км</Text>
      </View>
      <Text style={styles.testRequestRoute}>{displayTestAddress(request.origin)} → {displayTestAddress(request.destination)}</Text>
      <Text style={styles.testRequestMeta}>Виїзд: {departure}</Text>
      {admin && request.status!=='completed' && request.status!=='cancelled' && <TouchableOpacity style={styles.cancelRequestButton} onPress={()=>onCancel(request.id)}><Text style={styles.cancelRequestText}>🗑 Видалити заявку</Text></TouchableOpacity>}
      {!admin && request.isMine && (request.status==='searching' || (request.status==='accepted' && !!request.acceptedAt && Date.now()-new Date(request.acceptedAt).getTime()<10000)) && <TouchableOpacity style={styles.cancelRequestButton} onPress={() => onCancel(request.id)}><Text style={styles.cancelRequestText}>Скасувати заявку</Text></TouchableOpacity>}
    </View>
  );
}

function TripCard({ trip, onPress }: { trip: typeof sampleTrips[number]; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.tripCard} onPress={onPress}>
      <View style={styles.tripTop}><Text style={styles.tripTime}>{trip.time}</Text><View style={[styles.tripAccent, { backgroundColor: trip.color }]} /></View>
      <View style={styles.tripRoute}><View style={styles.tripStops}><View style={styles.tripDotStart} /><View style={styles.tripStem} /><View style={styles.tripDotEnd} /></View><View><Text style={styles.tripCity}>{trip.from}</Text><Text style={styles.tripCityEnd}>{trip.to}</Text></View><View style={styles.tripPriceWrap}><Text style={styles.tripPrice}>{trip.price}</Text><Text style={styles.tripSeats}>{trip.seats}</Text></View></View>
      <View style={styles.tripBottom}><Text style={styles.tripDriver}>{trip.driver} · {trip.car}</Text><Text style={styles.tripDetails}>Деталі →</Text></View>
    </TouchableOpacity>
  );
}

function NavItem({ icon, label, active, onPress }: { icon: string; label: string; active: boolean; onPress: () => void }) {
  return <TouchableOpacity style={styles.navItem} onPress={onPress}><Text style={[styles.navIcon, active && styles.navActive]}>{icon}</Text><Text style={[styles.navLabel, active && styles.navActive]}>{label}</Text></TouchableOpacity>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#191919' },
  screen: { flex: 1, backgroundColor: '#191919' },
  header: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', letterSpacing: 2 },
  brandAccent: { color: '#7CC8D6' },
  headerCaption: { color: '#718096', fontSize: 11, marginTop: 4, letterSpacing: 0.3 },
  avatar: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#2f2f2f', borderWidth: 1, borderColor: '#31536A', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#7CC8D6', fontWeight: '800', fontSize: 17 },
  modeSwitch: { marginHorizontal: 22, padding: 4, borderRadius: 14, backgroundColor: '#2d2d2d', flexDirection: 'row', marginBottom: 8 },
  modeButton: { flex: 1, paddingVertical: 11, borderRadius: 11, alignItems: 'center' },
  modeButtonActive: { backgroundColor: '#b3b3b3' },
  modeText: { color: '#94A3B8', fontSize: 14, fontWeight: '700' },
  modeTextActive: { color: '#111F2D' },
  content: { paddingHorizontal: 9, paddingTop: 4, paddingBottom: 4 },
  hero: { backgroundColor: '#333333', borderRadius: 25, padding: 20, overflow: 'hidden', borderWidth: 1, borderColor: '#35566C' },
  heroGlow: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: '#5c5c5c', opacity: 0.28, right: -65, top: -80 },
  eyebrow: { color: '#86CCD5', fontSize: 9, fontWeight: '900', letterSpacing: 1.7 },
  heroTitle: { color: '#FFFFFF', fontSize: 30, lineHeight: 35, fontWeight: '900', marginTop: 10 },
  heroSubtitle: { color: '#B7CBD6', fontSize: 13, lineHeight: 19, marginTop: 9, marginBottom: 17, maxWidth: 285 },
  routeCard: { backgroundColor: '#F7FAFC', borderRadius: 18, padding: 15 },
  routeLine: { flexDirection: 'row', alignItems: 'center', minHeight: 53 },
  dotStart: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#9d9d9d', marginHorizontal: 5 },
  dotEnd: { width: 10, height: 10, borderRadius: 2, backgroundColor: '#777777', marginHorizontal: 5 },
  routeInputWrap: { marginLeft: 12, flex: 1 },
  fieldLabel: { color: '#8392A5', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  routeInput: { color: '#12263A', fontSize: 16, fontWeight: '700', paddingVertical: 3 },
  routeDivider: { height: 1, backgroundColor: '#E4EAF0', marginLeft: 27 },
  rateRow: { borderTopWidth: 1, borderTopColor: '#E4EAF0', marginTop: 10, paddingTop: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rateLabel: { color: '#8392A5', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  rateInput: { color: '#12263A', fontSize: 15, fontWeight: '800', minWidth: 75, textAlign: 'right', paddingVertical: 4 },
  dateRow: { borderTopWidth: 1, borderTopColor: '#E4EAF0', marginTop: 10, paddingTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dateOptions: { flexDirection: 'row', gap: 7 },
  dateChip: { borderRadius: 9, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: '#EAF0F5' },
  dateChipActive: { backgroundColor: '#eaeaea' },
  dateChipText: { color: '#64748B', fontSize: 11, fontWeight: '700' },
  dateChipTextActive: { color: '#087D6D' },
  primaryButton: { backgroundColor: '#b3b3b3', minHeight: 49, borderRadius: 12, paddingHorizontal: 15, marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { color: '#111F2D', fontSize: 14, fontWeight: '900' },
  buttonArrow: { color: '#111F2D', fontSize: 20, fontWeight: '800', marginLeft: 9, marginTop: -2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 25, marginBottom: 12 },
  sectionTitle: { color: '#F3F7FB', fontSize: 17, fontWeight: '800' },
  sectionSubtitle: { color: '#718096', fontSize: 11, marginTop: 4 },
  seeAll: { color: '#7CC8D6', fontSize: 12, fontWeight: '700' },
  popularRow: { flexDirection: 'row', gap: 10 },
  popularCard: { flex: 1, backgroundColor: '#2b2b2b', borderRadius: 15, padding: 13, borderWidth: 1, borderColor: '#2A4056' },
  popularIcon: { fontSize: 20, marginBottom: 9 },
  popularRoute: { color: '#EAF2F8', fontSize: 12, fontWeight: '800' },
  popularMeta: { color: '#7CC8D6', fontSize: 11, marginTop: 5 },
  testRequestCard: { backgroundColor: '#2b2b2b', borderRadius: 16, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: '#29445A' },
  testRequestHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  testRequestBadge: { color: '#86CCD5', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  testRequestRate: { color: '#7CC8D6', fontSize: 12, fontWeight: '900' },
  testRequestRoute: { color: '#F1F5F9', fontSize: 16, fontWeight: '800', marginTop: 11 },
  testRequestMeta: { color: '#91A2B6', fontSize: 11, marginTop: 6 },
  cancelRequestButton: { alignSelf: 'flex-start', marginTop: 11, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: '#3A2630' },
  cancelRequestText: { color: '#FF9EAD', fontSize: 10, fontWeight: '800' },
  secondaryButton: { borderWidth: 1, borderColor: '#31536A', borderRadius: 11, padding: 12, alignItems: 'center', marginTop: 8 },
  secondaryButtonText: { color: '#86CCD5', fontSize: 12, fontWeight: '800' },
  tripCard: { backgroundColor: '#2b2b2b', borderRadius: 17, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: '#2A4056' },
  tripTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tripTime: { color: '#91A2B6', fontSize: 11, fontWeight: '600' },
  tripAccent: { width: 7, height: 7, borderRadius: 4 },
  tripRoute: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  tripStops: { width: 18, alignItems: 'center', marginRight: 9 },
  tripDotStart: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#b3b3b3' },
  tripStem: { width: 1, height: 18, backgroundColor: '#636363' },
  tripDotEnd: { width: 8, height: 8, borderRadius: 2, backgroundColor: '#aaaaaa' },
  tripCity: { color: '#F1F5F9', fontSize: 15, fontWeight: '800' },
  tripCityEnd: { color: '#F1F5F9', fontSize: 15, fontWeight: '800', marginTop: 9 },
  tripPriceWrap: { marginLeft: 'auto', alignItems: 'flex-end' },
  tripPrice: { color: '#7CC8D6', fontSize: 15, fontWeight: '900' },
  tripSeats: { color: '#8293A8', fontSize: 10, marginTop: 5 },
  tripBottom: { borderTopWidth: 1, borderTopColor: '#26394F', marginTop: 13, paddingTop: 10, flexDirection: 'row', justifyContent: 'space-between' },
  tripDriver: { color: '#91A2B6', fontSize: 10 },
  tripDetails: { color: '#7CC8D6', fontSize: 10, fontWeight: '800' },
  driverHero: { backgroundColor: '#323232', borderRadius: 24, padding: 21, borderWidth: 1, borderColor: '#2B6560' },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  statCard: { flex: 1, backgroundColor: '#2b2b2b', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#2A4056' },
  statValue: { color: '#7CC8D6', fontSize: 25, fontWeight: '900' },
  statLabel: { color: '#91A2B6', fontSize: 10, marginTop: 5 },
  stepCard: { flexDirection: 'row', padding: 15, backgroundColor: '#2b2b2b', borderRadius: 15, marginBottom: 9, borderWidth: 1, borderColor: '#2A4056' },
  stepNumber: { color: '#7CC8D6', fontSize: 17, fontWeight: '900', width: 43 },
  stepText: { flex: 1 },
  stepTitle: { color: '#F1F5F9', fontSize: 13, fontWeight: '800' },
  stepDescription: { color: '#91A2B6', fontSize: 11, lineHeight: 16, marginTop: 4 },
  pageTitle: { color: '#F3F7FB', fontSize: 25, fontWeight: '900', marginTop: 7 },
  pageSubtitle: { color: '#8293A8', fontSize: 12, marginTop: 6, marginBottom: 18 },
  emptyCard: { backgroundColor: '#2b2b2b', borderRadius: 19, padding: 22, alignItems: 'center', borderWidth: 1, borderColor: '#2A4056', marginTop: 18 },
  emptyIcon: { fontSize: 32, marginBottom: 12 },
  emptyTitle: { color: '#F1F5F9', fontSize: 16, fontWeight: '800', marginTop: 8 },
  emptyText: { color: '#91A2B6', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 },
  profileCard: { backgroundColor: '#2b2b2b', borderRadius: 20, padding: 22, alignItems: 'center', marginTop: 15, borderWidth: 1, borderColor: '#2A4056' },
  profileAvatar: { width: 68, height: 68, borderRadius: 23, backgroundColor: '#3a3a3a', alignItems: 'center', justifyContent: 'center' },
  profileAvatarText: { color: '#7CC8D6', fontSize: 27, fontWeight: '900' },
  profileName: { color: '#F1F5F9', fontSize: 18, fontWeight: '800', marginTop: 13 },
  profilePhone: { color: '#8293A8', fontSize: 11, marginTop: 5 },
  profileDivider: { height: 1, backgroundColor: '#3a3a3a', alignSelf: 'stretch', marginVertical: 18 },
  profileHint: { color: '#A5B4C5', fontSize: 12, lineHeight: 19, textAlign: 'center' },
  demoTag: { backgroundColor: '#363636', borderRadius: 7, paddingHorizontal: 10, paddingVertical: 6, marginTop: 17 },
  demoTagText: { color: '#86CCD5', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  notice: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#3A321F', borderColor: '#776236', borderWidth: 1, padding: 13, borderRadius: 12, marginTop: 16 },
  noticeText: { color: '#F4D58D', fontSize: 11, flex: 1, lineHeight: 16 },
  noticeClose: { color: '#F4D58D', fontSize: 20, marginLeft: 10 },
  footer: { color: '#52647A', fontSize: 10, textAlign: 'center', marginTop: 27, marginBottom: 8, letterSpacing: 0.7 },
  bottomNav: { backgroundColor: '#1b1b1b', borderTopWidth: 1, borderTopColor: '#1F3045', paddingTop: 9, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-around' },
  navItem: { alignItems: 'center', minWidth: 60 },
  navIcon: { color: '#718096', fontSize: 21, lineHeight: 24 },
  navLabel: { color: '#718096', fontSize: 9, marginTop: 3, fontWeight: '600' },
  navActive: { color: '#7CC8D6' },
});
