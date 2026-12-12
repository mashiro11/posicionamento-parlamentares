const PieChart = ({values, radius, width, height, style}) => {

    const total = values.reduce((acc, v) => acc + v.value, 0)
    const pseudoRadius = radius/2
    const circunference = 2 * Math.PI * pseudoRadius
    const slices = values.map(v => 
        ({
            color: v.color,
            dash: (v.value / total) * circunference, 
            gap: (1 - (v.value/total)) * circunference,
            title: `${Math.floor((v.value / total) * 1000) / 10}% - ${v.title}`
        }) 
    )

    let previousOffset = 0
    slices.forEach(slice => {
        slice.offset = previousOffset
        previousOffset -= slice.dash
    });

    return(
        <div style={style}>
            <svg height="100%" width="100%" viewBox={`0 0 ${4*pseudoRadius} ${4*pseudoRadius}`}>
                {slices.map( (slice, index) => 
                    <circle key={index} r={pseudoRadius} cx={`${2*pseudoRadius}`} cy={`${2*pseudoRadius}`} fill="transparent"
                            stroke={slice.color}
                            strokeWidth={radius}
                            strokeDasharray={`${ slice.dash } ${slice.gap}`} 
                            strokeDashoffset={`${slice.offset}`}
                    >
                        <title>{slice.title}</title>
                    </circle>
                )}
                        
            </svg>
        </div>
    )
}

export default PieChart