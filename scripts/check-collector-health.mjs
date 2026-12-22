const endpoint='https://tyvwhyobokwbwiapdoew.supabase.co/functions/v1/radar-collector?health=1';
try {
 const response=await fetch(endpoint,{signal:AbortSignal.timeout(25000)});
 const status=await response.json();
 for(const source of status.sources??[])console.log(`${source.healthy?'OK':'FAIL'} | ${source.source} | last success: ${source.last_success??'never'} | ${source.last_status??'unknown'}`);
 if(!response.ok||status.healthy!==true)throw Error('At least one collector has failed repeatedly or has not completed within 8 hours');
}catch(error){console.error(String(error));process.exitCode=1;}
