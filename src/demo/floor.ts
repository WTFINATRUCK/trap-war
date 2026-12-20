import * as THREE from "three";
import { Character, type loadCharacters } from "./characters";
import type { Shift } from "./shift";

// Keep the door lane clear. Recycle actors as orders turn over.
const spots = [[-28.37,-3.08],[-29.32,-2.28],[-30.32,-1.65],[-26.32,-1.5],[-26.18,-2.7],[-31.36,-1.8],[-32.25,-2.5]];
export class Floor {
  private cast:{actor:Character,id:number}[]=[];
  private ring=new THREE.Mesh(new THREE.RingGeometry(.35,.38,48),new THREE.MeshBasicMaterial({color:0xffbe49}));
  private beacon=new THREE.PointLight(0xff2040,0,10);
  private still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  constructor(scene:THREE.Scene,characters:Awaited<ReturnType<typeof loadCharacters>>) {
    const colors=["#b55429","#3d677c","#caa786","#386453","#792c4e","#424853","#58497a","#917349"];
    colors.forEach((Shirt,i)=>{
      const actor=new Character(characters.get(i%2?"local":"resident"),{Shirt,Skin:["#83482e","#c49267","#633822"][i%3]},1.67+.05*(i%4));
      actor.root.visible=false;
      scene.add(actor.root);
      this.cast.push({actor,id:-1});
    });
    this.ring.rotation.x=-Math.PI/2;
    scene.add(this.ring,this.beacon);
  }
  update(s:Shift,player:THREE.Vector3,camera:THREE.Camera,dt:number){
    const camLine=new THREE.Line3(camera.position,player.clone().setY(player.y+1.1));
    this.ring.visible=false;
    for(const entry of this.cast){
      const {actor,id}=entry;
      if(id<0)continue;
      const pos=actor.root.position;
      const index=s.line.findIndex(o=>o.id===id);
      const [x,z]=spots[index]??[-32,-4.4];
      const dx=x-pos.x,dz=z-pos.z,d=Math.hypot(dx,dz);
      if(index<0 && d<.1){actor.root.visible=false;entry.id=-1;continue}
      if(d>.04){
        const step=Math.min(1,dt*1.85/d);
        pos.x+=dx*step;pos.z+=dz*step;
        actor.root.rotation.y=Math.atan2(dx,dz);
      }else actor.root.rotation.y=Math.atan2(player.x-pos.x,player.z-pos.z);
      actor.play(d>.04?"Walk":"Idle");
      actor.update(dt);
      const point=pos.clone().setY(1.4);
      actor.root.visible=camLine.closestPointToPoint(point,true,new THREE.Vector3()).distanceTo(point)>.66;
      if(index===0){
        this.ring.position.copy(pos).setY(.18);
        this.ring.visible=actor.root.visible;
      }
    }
    for(const [i,o] of s.line.entries()){
      if(this.cast.some(a=>a.id===o.id))continue;
      const slot=this.cast.find(a=>a.id<0)??this.cast.find(a=>!s.line.some(b=>b.id===a.id))!;
      slot.id=o.id;
      const [x,z]=spots[i];
      slot.actor.root.position.set(x,.15,s.now?-.55:z+.36);
    }
    this.beacon.position.set(player.x,2,player.z+2);
    this.beacon.color.set(this.still||Math.sin(s.now*4)>0?0x276aff:0xff2030);
    this.beacon.intensity=s.patrol?(this.still?6:14*Math.abs(Math.sin(s.now*4))):0;
  }
}
