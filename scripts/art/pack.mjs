// Use @gltf-transform/{core,extensions,functions} 4.5.1 and meshoptimizer 1.3.0.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {meshopt, resample, prune} from '@gltf-transform/functions';
import {MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
for(const name of process.argv.slice(2)){
  const doc=await io.read('build/block/'+name+'.glb');
  await doc.transform(resample(),prune(),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:15,quantizeNormal:10}));
  await io.write('public/demo/assets/models/'+name+'.glb',doc);
}
