// Neutral visual-scene contract. A mismatch fails without modifying either scene.
// Does not load/rewrite any game or networking code.
export function validateSceneGeometry(root,geometry,{expectedCount,expectedVersion}) {
 if(!root || !root.userData || !Array.isArray(root.userData.obstacles)) throw new TypeError('scene geometry is missing')
 if(!Array.isArray(geometry)) throw new TypeError('movement geometry is missing')
 if(!Number.isInteger(expectedCount)||expectedCount<1)throw new TypeError('expectedCount required')
 const actual=root.userData.obstacles
 if(actual.length!==expectedCount||geometry.length!==expectedCount)
   return {ok:false,code:'COUNT_MISMATCH',expectedVersion,actualCount:actual.length,movementCount:geometry.length}
 if(actual!==geometry)
   return {ok:false,code:'GEOMETRY_IDENTITY_MISMATCH',expectedVersion,actualCount:actual.length,movementCount:geometry.length}
 if(actual.some(o=>!o||![o.x,o.z,o.width,o.depth,o.height,o.baseY].every(Number.isFinite)||o.width<=0||o.depth<=0||o.height<=0))
   return {ok:false,code:'INVALID_GEOMETRY_ENTRY',expectedVersion}
 return {ok:true,expectedVersion,count:actual.length}
}
