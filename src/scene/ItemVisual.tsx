/** Gives every mesh of a part or wire its shared material and outline for the item's state. */
import { Outlines } from '@react-three/drei'
import { createContext, useContext, type ReactNode } from 'react'
import { getMaterial, type Look, type MaterialName } from './materials'

interface ItemStyle {
  look: Look
  outline: string | null
}

const ItemContext = createContext<ItemStyle>({ look: 'normal', outline: null })

export function ItemStyleProvider({ look, outline, children }: ItemStyle & { children: ReactNode }) {
  return <ItemContext value={{ look, outline }}>{children}</ItemContext>
}

export function useLook() {
  const { look, outline } = useContext(ItemContext)
  const ghost = look === 'ghost'
  return {
    look,
    outline,
    ghost,
    /** Spread onto a mesh: shared material, plus shadow unless the item is a ghost. */
    mesh: (name: MaterialName) => ({ material: getMaterial(name, look), castShadow: !ghost }),
  }
}

/** Put inside the main mesh(es) of an item. */
export function ItemOutline({ angle }: { angle?: number }) {
  const { outline } = useContext(ItemContext)
  if (!outline) return null
  return <Outlines color={outline} thickness={2} angle={angle} />
}
