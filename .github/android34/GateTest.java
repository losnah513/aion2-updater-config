package info.kinojo.alert;
import org.json.*;
import java.time.Instant;
public class GateTest{
 public static void main(String[]args)throws Exception {
  long t=Instant.parse("2026-12-23T08:00:00Z").toEpochMilli();
  JSONObject item=new JSONObject().put("phase","planned").put("start","2026-12-23T08:00:00Z").put("end","2026-12-23T09:00:00Z");
  JSONObject feed=new JSONObject().put("items",new JSONArray().put(item)).put("received",t);
  if(Maintenance.blocked(feed,t-1)||!Maintenance.blocked(feed,t)||Maintenance.blocked(feed,t+3600000)) throw new Error("planned");
  item.put("phase","extended").put("end","2026-12-23T09:30:00Z");
  if(!Maintenance.blocked(feed,t+4000000)||Maintenance.blocked(feed,t+5400000))throw new Error("extended");
  item.put("phase","completed"); if(Maintenance.blocked(feed,t+4100000))throw new Error("early close");
  feed.put("blocked",true); if(!Maintenance.blocked(feed,t+6000000)||Maintenance.blocked(feed,t+21600000))throw new Error("cache");
  System.out.println("PASS scheduled, start, finish, extension, early close, offline cache and expiry");
 }
}
