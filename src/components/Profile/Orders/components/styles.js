import styled from "@emotion/styled";

export const statusColors = {
    new: '#56d956',
    in_progress: '#ffe078',
    delivery: 'orange',
    success: 'lightblue',
    canceled: "lightcoral",
    returned: "lightcoral"
}

export const Wrapper = styled.div`
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    padding: 10px;
    border-bottom: 1px solid grey;
`
export const ProductWrapper = styled.div`
    display: flex;
    gap: 6px;
    align-items: center;

  @media screen and (max-width: 767px) {
    align-items: flex-start; min-width: 0; overflow-wrap: anywhere; > div { min-width: 0; }
  }
`
export const ImageWrapper = styled.div`
    height: 200px;
    width: 250px;
    position: relative;

    img {
        object-fit: contain;
        object-position: left center;
    }

  @media screen and (max-width: 767px) {
    width: 90px; height: 110px; flex: 0 0 90px;
  }
`

export const Status = styled.p`
display: flex;
gap: 6px;
align-items: center;
span {
    padding: 2px 10px;
    width: fit-content;
    border-radius: 14px;
    ${({ status }) => status && `background: ${statusColors[status]}`};
    display: flex;
    align-items: center;
}

  @media screen and (max-width: 767px) {
    flex-wrap: wrap;
  }
`
