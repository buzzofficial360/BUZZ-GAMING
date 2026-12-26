import {useEffect,useRef,type ReactNode} from 'react'

export function RaceMenu({label,children}:{label:string,children:ReactNode}){
  const element=useRef<HTMLDetailsElement>(null)
  useEffect(()=>{
    const outside=(e:PointerEvent)=>{
      const menu=element.current
      if(menu?.open && !menu.contains(e.target as Node))menu.open=false
    }
    document.addEventListener('pointerdown',outside)
    return ()=>document.removeEventListener('pointerdown',outside)
  },[])
  return <details className="yr-menu" ref={element} name="yr-controls"
    onKeyDown={e=>{
      if(e.key==='Escape'){
        e.stopPropagation()
        e.currentTarget.open=false
        e.currentTarget.querySelector('summary')?.focus()
      }
    }}>
    <summary>{label}</summary>
    <div className="yr-items" onClick={e=>{
      if((e.target as Element).closest('button') && element.current)element.current.open=false
    }}>{children}</div>
  </details>
}
