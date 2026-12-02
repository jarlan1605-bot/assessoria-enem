// Regra única de senha do site (o servidor confere a mesma regra em api/usuarios.js)
export function problemaSenha(s) {
  s = String(s || '')
  if (s.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (!/[A-Za-zÀ-ÿ]/.test(s) || !/\d/.test(s)) return 'Use letras e números na senha.'
  if (/^(.)\1+$/.test(s) || /^(12345678|password|senha123|abc12345|qwerty12)/i.test(s)) return 'Essa senha é fácil demais de adivinhar. Escolha outra.'
  return ''
}

// Senha provisória forte (gerada no aparelho com números aleatórios seguros)
export function gerarSenha(tam = 10) {
  const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ'
  const nums = '23456789'
  const r = new Uint32Array(tam)
  crypto.getRandomValues(r)
  let s = ''
  for (let i = 0; i < tam; i++) s += (i % 3 === 2 ? nums : letras)[r[i] % (i % 3 === 2 ? nums.length : letras.length)]
  return s
}
