export const address = '2nd Floor, AS and Associates, New Road, near Vishwakrma Mandir, Ganpti Market, Naya Bass, Churu, Rajasthan 331001'
const location = encodeURIComponent('OptiMedia Solutions, ' + address)
export const directions = 'https://www.google.com/maps/dir/?api=1&destination=' + location
export const mapEmbed = 'https://www.google.com/maps?q=' + location + '&output=embed'
